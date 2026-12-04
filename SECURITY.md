# Security Policy

## Supported Versions

The following versions of **SUB** are currently supported with security and stability updates.

| Version | Supported |
| -------- | --------- |
| 1.0.x (latest release) | ✅ |
| < 1.0.0 | ❌ |

---

## Reporting a Vulnerability

If you discover a security vulnerability, privacy leak, or behavior that could negatively impact users or the host browser environment, please report it responsibly.

### Before Reporting

Please ensure that:

- The issue is reproducible.
- You are using the latest supported release of **SUB** (v1.0.0+).
- The issue is not caused by modified builds, unsupported browser forks, or conflicting third-party extensions.

### How to Report

You can report vulnerabilities through:

- **GitHub Issues:** [hamzabellouch/sub-ex/issues](https://github.com/hamzabellouch/sub-ex/issues) (for general non-sensitive bugs or security queries)
- **Email Contact:** `hamzabellouchcontact@gmail.com` (for sensitive vulnerabilities, security disclosures, or exploit details)

When submitting a report, please include:

- Browser name and version (e.g., Chrome 130+, Firefox 132+, Edge 130+)
- Operating system and version (e.g., Windows 11, macOS Sequoia, Ubuntu 24.04)
- **SUB** version (e.g., v1.0.0)
- Steps to reproduce the vulnerability
- Target webpage URL where the issue occurred (if applicable)
- Console error logs or debug screenshots (if available)
- A clear assessment of the potential security or privacy impact

### Response Policy

Security reports are reviewed as quickly as possible.

If a report is confirmed:

- The vulnerability will be investigated and patched promptly.
- A fix will be included in the next update release.
- Credit will be given to the reporter upon request.

If a report cannot be reproduced, lacks actionable information, or is determined not to be a security issue, it will be closed with a clear explanation.

---

## Security & Architecture Notes

**SUB** executes within your browser and is architected under strict Manifest V3 security principles:

- **Strict Content Security Policy:** Extension pages enforce `script-src 'self'; object-src 'self'`. All runtime code (`popup.js`, `background.js`, `content.js`, `free-translator.js`, `storage.js`) is bundled locally, prohibiting `eval` and remote script execution.
- **Credential-Free Translation Requests:** Public translation requests use `credentials: 'omit'` over HTTPS, ensuring no browser cookies or authentication headers are sent.
- **Safe Local Storage Isolation:** User preferences are persisted strictly within the extension's private sandboxed `storage`, isolated from visited webpages.
- **Zero Background Telemetry:** The extension contains zero tracking SDKs, analytics beacons, or advertising trackers.

Users are encouraged to:

- Keep **SUB** updated to the latest release.
- Install the extension only from the official repository ([hamzabellouch/sub-ex](https://github.com/hamzabellouch/sub-ex)) or verified store listings.
- Avoid installing modified, repackaged, or unofficial third-party builds.
- Report any unexpected behavior that could affect security or browsing stability.

Security, user privacy, and dependable local execution are foundational priorities for this project.
