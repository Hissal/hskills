'use strict';
const fs = require('node:fs');
const http = require('node:http');
const {TOOLS} = require('./catalogue.js');
const {sheet} = require('./cards.js');
const {lend, giveBack, openLoans} = require('./loans.js');
const {join} = require('./members.js');

const PAGES = {
  'GET /tools': async () => TOOLS,
  'GET /loans': dir => openLoans(dir),
  'POST /loans': (dir, body) => lend(dir, body),
  'POST /returns': (dir, body) => giveBack(dir, body.tool),
  'POST /members': (dir, body) => join(dir, body),
  'GET /cards': async () => sheet(TOOLS),
};

async function bodyOf(request) {
  let text = '';
  for await (const chunk of request) text += chunk;
  return text ? JSON.parse(text) : {};
}

function createServer(dir) {
  return http.createServer(async (request, response) => {
    const page = PAGES[`${request.method} ${request.url}`];
    if (!page) {
      response.writeHead(404).end();
      return;
    }
    try {
      const answer = await page(dir, await bodyOf(request));
      if (typeof answer === 'string') response.writeHead(200, {'content-type': 'text/plain'}).end(answer);
      else response.writeHead(200, {'content-type': 'application/json'}).end(JSON.stringify(answer));
    } catch (error) {
      response.writeHead(400, {'content-type': 'application/json'}).end(JSON.stringify({error: error.message}));
    }
  });
}

if (require.main === module) {
  const dir = process.env.DATA_DIR || 'data';
  fs.mkdirSync(dir, {recursive: true});
  createServer(dir).listen(process.env.PORT || 8080);
}

module.exports = {createServer};
