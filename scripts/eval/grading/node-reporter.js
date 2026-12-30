'use strict';
module.exports = async function* report(source) {
  const open = [];
  for await (const {type, data} of source) {
    if (type === 'test:start') open[data.nesting] = data.name;
    if (type !== 'test:pass' && type !== 'test:fail') continue;
    if (data.details?.type === 'suite') continue;
    const error = data.details?.error;
    const cause = error?.cause ?? error;
    const status = data.skip !== undefined || data.todo !== undefined ? 'skip' : type === 'test:pass' ? 'pass' : cause?.code === 'ERR_ASSERTION' || cause?.name === 'AssertionError' ? 'fail' : 'error';
    const id = [data.file?.split('/').pop(), ...open.slice(0, data.nesting), data.name].join(' > ').replaceAll('(', '[');
    yield JSON.stringify({id, status, message: String(cause?.message ?? '').slice(0, 400)}) + '\n';
  }
};
