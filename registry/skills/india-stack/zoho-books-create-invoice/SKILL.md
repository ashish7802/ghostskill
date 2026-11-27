---
name: zoho-books-create-invoice
version: 1.0.0
description: Create a GST-compliant invoice in Zoho Books
target_domain: www.zohoapis.in
---

# zoho-books-create-invoice

Zero-LLM-Cost deterministic GhostSkill compiled for `www.zohoapis.in`.

## Inputs
- `customer_id` (string, required): Zoho customer ID
- `invoice_number` (string, required): Invoice number

## Endpoints
- `POST /books/v3/invoices`

## Usage
```bash
npx ghostskill run zoho-books-create-invoice --input '{}'
```
