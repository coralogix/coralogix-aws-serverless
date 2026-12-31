/**
 * AWS Lambda function for Coralogix OpenSearch reports generation
 *
 * @file        This file is lambda function source code
 * @author      Coralogix Ltd. <info@coralogix.com>
 * @link        https://coralogix.com/
 * @copyright   Coralogix Ltd.
 * @licence     Apache-2.0
 * @version     3.1.3
 * @since       1.0.0
 */

"use strict";

// Import required libraries
const sesClientModule = require("@aws-sdk/client-sesv2");
const assert = require("assert");
const opensearch = require("@opensearch-project/opensearch");
const jmespath = require("jmespath-plus");
const jsonexport = require("jsonexport");
const nodemailer = require("nodemailer");

// Check Lambda function parameters
assert(process.env.api_key, "No API key!");
assert(process.env.index, "No OpenSearch index!");
assert(process.env.query, "No OpenSearch query!");
assert(process.env.template, "No report template!");
assert(process.env.sender, "No report sender!");
assert(process.env.recipient, "No recipient sender!");
assert(process.env.coralogix_endpoint, "No Coralogix endpoint!");
assert(process.env.subject, "No subject!");
assert(process.env.request_timeout, "No request timeout!");

// Upstream errors can quote the query, report rows or addresses, so a failure reports only
// the stage, the HTTP status and a code from this list.
const SAFE_CODES = new Set([
    'ConnectionError', 'DeserializationError', 'NoLivingConnectionsError', 'ResponseError', 'TimeoutError',
    'ECONNREFUSED', 'ECONNRESET', 'ENOTFOUND', 'ETIMEDOUT',
    'AccessDeniedException', 'AccountSuspendedException', 'BadRequestException', 'LimitExceededException',
    'MailFromDomainNotVerifiedException', 'MessageRejected', 'NotFoundException', 'SendingPausedException',
    'TooManyRequestsException'
]);

function safeError(stage, error) {
    const status = error?.meta?.statusCode ?? error?.$metadata?.httpStatusCode;
    const code = [error?.code, error?.name].find((value) => SAFE_CODES.has(value));
    const details = [Number.isInteger(status) && `status ${status}`, code].filter(Boolean);
    return new Error([`${stage} failed`, ...details].join(', '));
}

/**
 * @description Lambda function handler
 * @param {object} event - Event data
 * @param {object} context - Function context
 * @returns {Promise<string>} Function result
 */
async function handler(event, context) {
    console.log('Handler started');
    const reportTime = new Date().toISOString();

    let stage = 'Client setup';
    try {
        console.log('Initializing OpenSearch client');
        const searchClient = new opensearch.Client({
            node: process.env.coralogix_endpoint,
            maxRetries: 3,
            requestTimeout: process.env.request_timeout,
            headers: {
                'Authorization': `Bearer ${process.env.api_key}`
            }
        });

        console.log('Configuration:', {
            coralogixEndpoint: process.env.coralogix_endpoint,
            requestTimeout: process.env.request_timeout,
            region: process.env.AWS_REGION
        });

        stage = 'Query parsing';
        const query = JSON.parse(process.env.query);

        console.log('Executing OpenSearch query');
        stage = 'OpenSearch query';
        const result = await searchClient.search({
            index: process.env.index,
            body: query
        });

        stage = 'Response parsing';
        let responseBody;
        if (typeof result.body === 'string') {
            responseBody = JSON.parse(result.body);
            console.log('Parsed response body aggregations');
        } else {
            responseBody = result.body;
        }

        // Debug the complete response
        // console.log('Full OpenSearch response:', JSON.stringify(result));

        console.log('Converting results to CSV');
        stage = 'Report generation';
        const csv = await new Promise((resolve, reject) => {
            const templateResult = jmespath.search(responseBody, process.env.template);
            console.log('Rows after JMESPath template:', Array.isArray(templateResult) ? templateResult.length : Number(Boolean(templateResult)));

            // If response is empty – exit function before attempting to convert to CSV and send email
            if (!templateResult || (Array.isArray(templateResult) && templateResult.length === 0)) {
                console.log('No results found after template application');
                resolve('No data found\n');
                return;
            }

            jsonexport(templateResult, (error, csv) => {
                if (error) {
                    reject(error);
                } else {
                    console.log('CSV generated, size:', csv.length);
                    resolve(csv);
                }
            });
        });

        console.log('Initializing SES client');
        stage = 'Email delivery';
        const ses = new sesClientModule.SESv2Client({
            region: process.env.AWS_REGION
        });
        const transporter = nodemailer.createTransport({
            SES: { sesClient: ses, SendEmailCommand: sesClientModule.SendEmailCommand }
        });

        console.log('Sending email');
        await transporter.sendMail({
            from: process.env.sender,
            to: process.env.recipient,
            subject: process.env.subject,
            text: 'Please find the attached report.',
            attachments: [
                {
                    filename: `report_${reportTime}.csv`,
                    content: csv
                }
            ]
        });

        console.log('Email sent successfully');
        return 'Report sent successfully';
    } catch (error) {
        const safe = safeError(stage, error);
        console.error('Error in handler:', safe.message);
        throw safe;
    }
}

exports.handler = handler;
