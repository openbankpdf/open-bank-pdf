# Security

## Reporting a problem

Please report security problems privately through GitHub: open this repository's **Security** tab and choose **Report a vulnerability**. Don't open a public issue, and don't include real bank statements in your report. A made-up example that shows the problem is best.

We'll look into every report and credit you in the changelog if you'd like.

## What counts

- Input that crashes the library, hangs it, or makes it use excessive memory
- Any code that sends, stores or logs data, which would break the library's privacy rules
- Output that leaks more than intended, such as `diagnose()` including amounts, names or account numbers

Reading a statement incorrectly is a bug, not a security problem: please open a normal issue with a made-up example.

## Scope

This library only reads text that your app has already taken from a PDF. Opening the PDF itself is done by pdf.js or whichever extractor you use, so problems in PDF opening belong to that project. Keep pdf.js up to date in your app.
