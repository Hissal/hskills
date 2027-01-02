'use strict';
const fs = require('node:fs');
const net = require('node:net');

const PORT = 3128;
const LONGEST_REQUEST = 16384;

const address = (host, port = 443) => `${host.toLowerCase()}:${port}`;

// The gate runs outside the session: an HTTPS proxy on a socket file that connects to the given hosts and refuses the rest.
function openGate(folder, hosts) {
  const allowed = new Set(hosts.map(host => address(...host.split(':'))));
  const reached = new Set();
  const refused = new Set();
  const sockets = new Set();
  const track = socket => { sockets.add(socket); socket.on('close', () => sockets.delete(socket)); return socket; };
  const server = net.createServer({allowHalfOpen: true}, client => {
    track(client).on('error', () => client.destroy());
    let request = Buffer.alloc(0);
    const read = data => {
      request = Buffer.concat([request, data]);
      const end = request.indexOf('\r\n\r\n');
      if (end < 0 && request.length < LONGEST_REQUEST) return;
      client.off('data', read);
      client.pause();
      const line = request.toString('latin1').split('\r\n')[0];
      const [, host, port] = line.match(/^CONNECT ([^\s:]+):(\d+) /) || [];
      const to = host ? address(host, port) : line.match(/^\w+ http:\/\/([^/\s]+)/)?.[1] ?? 'an unreadable request';
      if (end < 0 || !host || !allowed.has(to)) { refused.add(to); client.end('HTTP/1.1 403 Forbidden\r\nContent-Length: 0\r\nConnection: close\r\n\r\n'); return; }
      const upstream = track(net.connect({host, port: Number(port), allowHalfOpen: true}));
      upstream.on('error', () => client.destroy());
      client.on('close', () => upstream.destroy());
      upstream.on('close', () => client.destroy());
      upstream.on('connect', () => {
        reached.add(to);
        client.write('HTTP/1.1 200 Connection established\r\n\r\n');
        upstream.write(request.subarray(end + 4));
        client.pipe(upstream).pipe(client);
      });
    };
    client.on('data', read);
  });
  // A socket's path may hold about 100 bytes, and a run folder's may be longer.
  const handle = fs.openSync(folder, 'r');
  return new Promise((resolve, reject) => {
    server.on('error', reject);
    server.listen(`/proc/self/fd/${handle}/gate.sock`, () => resolve({
      reached, refused,
      close: () => { for (const socket of sockets) socket.destroy(); server.close(); fs.closeSync(handle); fs.rmSync(`${folder}/gate.sock`, {force: true}); },
    }));
  });
}

// The relay runs beside the session, whose only network is its own loopback.
function relay(socketFile) {
  net.createServer({allowHalfOpen: true}, client => {
    const gate = net.connect({path: socketFile, allowHalfOpen: true});
    client.on('error', () => gate.destroy());
    gate.on('error', () => client.destroy());
    client.on('close', () => gate.destroy());
    gate.on('close', () => client.destroy());
    client.pipe(gate).pipe(client);
  }).listen(PORT, '127.0.0.1', () => console.log('open'));
}

module.exports = {openGate, PORT};
if (require.main === module) relay(process.argv[2]);
