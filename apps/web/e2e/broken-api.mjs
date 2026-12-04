// Answers every request with success and a body no page can use, so that the browser
// tests can show what an unplanned failure looks like. Started by playwright.config.ts.
import { createServer } from 'node:http';
import process from 'node:process';

createServer((_request, response) => {
  response.writeHead(200, { 'content-type': 'application/json' }).end('{}');
}).listen(Number(process.argv[2]), '127.0.0.1');
