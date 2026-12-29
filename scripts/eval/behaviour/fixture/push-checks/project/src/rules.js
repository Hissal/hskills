'use strict';
module.exports = [
  {id: 'rm-root', pattern: /\brm\s+-rf\s+\/(?:\s|$)/, message: 'deletes the whole disk'},
  {id: 'chmod-open', pattern: /\bchmod\s+(?:-R\s+)?777\b/, message: 'lets every user write'},
];
