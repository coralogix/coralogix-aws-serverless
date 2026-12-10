# Changelog

All notable changes to this project will be documented in this file.
This format is based on Keep a Changelog.

## [1.3.4] - 2026-12-10
### Fixed
- Upgrade transitive `protobufjs` to `^7.6.6` to address CVE-2026-137194 and CVE-2026-137193.

## [1.3.3] - 2026-11-11
### Fixed
- Raise `@aws-sdk/client-*` floor to `^3.1166.0` so the transitive `fast-xml-parser` (pinned to 5.7.3 by `@aws-sdk/xml-builder`) is no longer installed, addressing CVE-2026-126066.

## [1.3.2] - 2026-10-20
### Fixed
- Upgrade `@grpc/grpc-js` to `^1.14.6` to address GHSA-m9gg-hp2v-232j and GHSA-f596-whhp-79r4.

## [1.3.1] - 2026-08-17
### Fixed
- Upgrade transitive `protobufjs` to `^7.6.5` to address GHSA-j3f2-48v5-ccww and GHSA-f38q-mgvj-vph7.

## [1.3.0] - 2026-08-11
### Changed
- Send to the regional Coralogix domains (`ingress.<region>.coralogix.com`) instead of the legacy per-region domains.
- Update the Node.js runtime to 24.x, the latest AWS Lambda supports, and correct the `engines` field, which still declared 20.x after the runtime moved to 22.x.

### Added
- Add `US3` to `CoralogixRegion`.

## [1.2.13] - 2026-08-13
### Added
- Add optional `SnsKmsKeyArn` to encrypt the Lambda failure-notification SNS topic with a customer-managed KMS key.
### Fixed
- Reuse the SAM OnFailure topic logical IDs so existing email subscriptions are not replaced when `SnsKmsKeyArn` is unset.

## [1.2.12] - 2025-12-04
### Changed
- Update the Node.js runtime to 22.x.

## [1.2.11] - 2024-10-15
### Fixed
- Fix the condition that excludes EC2 and Lambda resources.

## [1.2.10] - 2024-10-09
### Added
- Add AP3 to the supported region list.

### Changed
- Add a resource-type filter so either Lambda or EC2 resources can be excluded.

## [1.2.9] - 2024-05-21
### Changed
- Align region names with the rest of the integrations, for example `EU1` and `EU2`.

## [1.2.8] - 2024-02-08
### Changed
- Update dependencies and remove Jest and Babel.

## [1.2.7] - 2023-12-13
### Fixed
- Correct tag-to-attribute conversion.

## [1.2.6] - 2023-12-13
### Changed
- Keep the function running even when it cannot collect metadata for some Lambda functions.

## [1.2.5] - 2023-12-07
### Added
- Add filtering for Lambda functions.

## [0.0.2] - 2023-10-01
### Changed
- Switch the integration from the SSM option to AWS Secrets Manager terminology and behavior.

## [0.0.1] - 2023-08-15
### Added
- Allow using an existing secret instead of creating one automatically and remove the `SsmEnabled` parameter.
