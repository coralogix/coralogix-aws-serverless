# Changelog

All notable changes to this project will be documented in this file.
This format is based on Keep a Changelog.

## [0.4.4] - 2026-12-10
### Security
- Upgrade `protobufjs` to `^7.6.6` in the generator to address CVE-2026-137194 and CVE-2026-137193.

## [0.4.3] - 2026-10-25
### Security
- Upgrade `@grpc/grpc-js` to `^1.14.6` in the generator to address CVE-2026-48068, CVE-2026-48069, CVE-2026-101915 and CVE-2026-101916.
- Upgrade `lodash` to `^4.18.1` in the collector to address CVE-2026-2950.

## [0.4.2] - 2026-10-16
### Fixed
- Set `CROSSACCOUNT_MODE` as a scalar `!Ref` instead of a YAML list, which failed CloudFormation property validation when the template was deployed directly.

## [0.4.1] - 2026-08-17
### Fixed
- Upgrade transitive `protobufjs` to `^7.6.5` to address GHSA-j3f2-48v5-ccww and GHSA-f38q-mgvj-vph7.

## [0.4.0] - 2026-08-11
### Changed
- Send to the regional Coralogix domains (`ingress.<region>.coralogix.com`) instead of the legacy per-region domains.
- Update the Node.js runtime to 24.x, the latest AWS Lambda supports.

### Added
- Add `US3` to `CoralogixRegion`.

## [0.3.3] - 2026-08-13
### Added
- Add optional `SnsKmsKeyArn` to encrypt the Lambda failure-notification SNS topic with a customer-managed KMS key.
### Fixed
- Reuse the SAM OnFailure topic logical IDs so existing email subscriptions are not replaced when `SnsKmsKeyArn` is unset.

## [0.3.2] - 2025-02-20
### Added
- Assume a cross-account IAM role when querying an AWS Config aggregator in a different account via the `ConfigCrossAccountRole` parameter.

## [0.3.1] - 2025-05-05
### Fixed
- Mention `crossaccount.js` in `package.json` so it is included in the build output.

## [0.3.0] - 2025-04-30
### Added
- Support cross-account collection through both AWS Config and static account lists.
- Enable cross-account EventBridge event reception through the SQS queue.
- Filter functions by the telemetry-exporter layer.

### Changed
- Split StaticIAM configuration between the `CROSSACCOUNT_IAM_ACCOUNTIDS` and `CROSSACCOUNT_IAM_ROLE_NAME` environment variables.

### Fixed
- Stop using `GetFunctionCommand` in the collection flow to avoid exposing source-code links in command output.

## [0.2.0] - 2025-04-02
### Added
- Add support for collecting metadata across multiple regions and accounts.

### Fixed
- Align JavaScript line endings so files consistently end with semicolons.

## [0.1.4] - 2025-02-19
### Fixed
- Reduce the default EC2 batch size from 50 to 25 and make the chunk size configurable.

## [0.1.3] - 2025-02-17
### Fixed
- Rewrite EC2 batch collection to avoid exceeding the SQS message size limit.

## [0.1.2] - 2025-02-04
### Fixed
- Adjust the CloudTrail S3 bucket name so it stays within the 63-character limit.

## [0.1.1] - 2025-01-31
### Fixed
- Remove the non-existent function from the SAM template and hardcode the message retention period to one hour instead of using the resource TTL.
- Update the GitHub Actions publish step to store the multi-function SAM template.

## [0.1.0] - 2025-01-28
### Added
- Initial release.
