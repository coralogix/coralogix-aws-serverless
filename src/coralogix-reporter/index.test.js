'use strict';

const assert = require('node:assert');
const http = require('node:http');
const { after, before, beforeEach, test } = require('node:test');
const { format } = require('node:util');
const ses = require('@aws-sdk/client-sesv2');

let reply;
let sendEmail;
let logs = [];
let server;
let handler;

for (const level of ['log', 'warn', 'error']) {
    console[level] = (...args) => logs.push(format(...args));
}
ses.SESv2Client.prototype.send = async () => sendEmail();

before(async () => {
    server = http.createServer((request, response) => {
        response.writeHead(reply.status, { 'content-type': 'application/json' });
        response.end(reply.body);
    });
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    Object.assign(process.env, {
        api_key: 'key', index: '*', query: '{}', template: 'rows', subject: 'Report',
        sender: 'sender@example.com', recipient: 'recipient@example.com', request_timeout: '5000',
        coralogix_endpoint: `http://127.0.0.1:${server.address().port}`, AWS_REGION: 'eu-west-1'
    });
    ({ handler } = require('./index'));
});

after(() => server.close());

beforeEach(() => {
    logs = [];
    reply = { status: 200, body: JSON.stringify({ rows: [{ user: 'ROW_MARKER' }] }) };
    sendEmail = () => ({ MessageId: 'id' });
    Object.assign(process.env, { query: '{}', sender: 'sender@example.com', recipient: 'recipient@example.com' });
});

const SECRETS = /ROW_MARKER|QUERY_MARKER|@example\.com/;

async function assertFailsSafely(message) {
    await assert.rejects(handler({}, {}), (error) => {
        assert.strictEqual(error.message, message);
        assert.doesNotMatch(format(error), SECRETS);
        return true;
    });
    assert.doesNotMatch(logs.join('\n'), SECRETS);
    assert.ok(logs.some((line) => line.includes(message)));
}

test('keeps a malformed 200 response out of the error', async () => {
    reply = { status: 200, body: 'ROW_MARKER more text' };
    await assertFailsSafely('OpenSearch query failed, DeserializationError');
});

test('keeps the reason of a 400 response out of the error', async () => {
    const cause = { type: 'parsing_exception', reason: 'ROW_MARKER' };
    reply = { status: 400, body: JSON.stringify({ error: { ...cause, root_cause: [cause] }, status: 400 }) };
    await assertFailsSafely('OpenSearch query failed, status 400, ResponseError');
});

test('keeps an invalid query out of the error', async () => {
    process.env.query = 'QUERY_MARKER {';
    await assertFailsSafely('Query parsing failed');
});

test('keeps the addresses of an SES rejection out of the error', async () => {
    sendEmail = () => {
        throw Object.assign(new Error('Email address is not verified: recipient@example.com'),
            { name: 'MessageRejected', $metadata: { httpStatusCode: 400 } });
    };
    await assertFailsSafely('Email delivery failed, status 400, MessageRejected');
});

test('keeps rows and addresses out of a successful run when sender is the recipient', async () => {
    process.env.recipient = process.env.sender;
    assert.strictEqual(await handler({}, {}), 'Report sent successfully');
    assert.doesNotMatch(logs.join('\n'), SECRETS);
    assert.ok(logs.includes('Rows after JMESPath template: 1'));
});
