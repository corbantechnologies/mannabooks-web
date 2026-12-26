# Documents

**An extra module, free until 31 January 2027:** an admin switches it on in **Organisation > Modules**.

Your own document templates, filled in as numbered documents: meeting minutes, weekly ledgers, cue sheets, contracts, offer letters, whatever your business writes. Signatories sign with their uploaded signature, and each document downloads as a PDF or a Word file.

## Templates

**Documents > Actions > Templates > New template.** Upload the Word document you already use (see below), or build it on screen: start blank, or from a starting point (minutes, a weekly ledger, a cue sheet, a service contract, an offer letter, a work-for-hire agreement) and change it to fit how your business writes it.

- **Name, kind and number prefix:** MIN gives MIN-2026-0001.
- **Fields,** in order: short or long text, number, amount, date, time, yes or no, a choice from your list, a colleague, a customer, a supplier, a project, a section heading, or a **table** whose columns you name (rows are added as people fill it in).
- **Fixed text** printed above the fields, with merge fields such as {{business.name}}, {{today}}, {{customer.name}}, {{employee.full_name}}, {{document.number}} or any field's name, e.g. {{start_date}}.
- **Who signs it,** in order. None: a document is final as soon as it is finished.
- **Others who sign on paper,** such as the client or a freelancer: each gets a line for their signature, name and date. For templates built on screen; in a Word file, draw the lines yourself.
- **Who may use it:** departments ticked, or everyone.

Admins, owners, finance, HR (Documents: manage) and heads of department build templates.

## Use your own Word document

Your contract, letter or form stays exactly as you designed it: MannaBooks only fills in the blanks.

1. **Mark the blanks in Word.** Type each one in double curly brackets, e.g. {{client name}} or {{start date}}. Use any words you like. The same words in two places are filled in once and show in both.
2. **Save it as a Word Document (.docx)** and upload it under **New template > Upload a Word file** (up to 10 MB).
3. **Check the fields.** Each blank is listed with a kind already guessed: a date, an amount, a customer. Change what isn't right, say which are needed, and tick who signs.
4. **Actions > See a sample PDF** shows how it will look. Then **Save template**: it stays off until you do.

**Tables that grow.** Make a table in Word with its headings and one row under them. In that row write the table's name, a colon and the column: {{items: description}}, {{items: quantity}}, {{items: amount}}. People add as many entries as they need, and the row repeats for each.

**Where people sign.** Put {{signature 1}} where the first signatory signs and {{signature 2}} for the second. {{signatory 1}}, {{signatory title 1}} and {{signed on 1}} give the name, title and date. Leave them out and the signatures go at the end.

**Filled in for you:** {{business.name}}, {{business.address}}, {{business.kra_pin}}, {{today}}, {{document.number}}, {{document.title}}, {{customer.name}}, {{customer.email}}, {{customer.kra_pin}}, {{employee.full_name}}, {{employee.job_title}}, {{employee.staff_number}} and {{employee.department}}. If the file uses a customer's or an employee's details, the draft asks whose.

**Changing it later.** **Actions > Upload a newer Word file.** Fields that are still there keep their settings, drafts use the new file, and final documents stay exactly as they were signed.

**Good to know**

- Upload the Word file, not a PDF: a PDF can't be filled in cleanly.
- The Word download is your own file, filled in. The PDF is drawn from it and may break a line or a page slightly differently from Word. Check the sample first.
- A document that isn't final prints DRAFT at the top, and its empty blanks show their names.

## Filling in a document

**Actions > New document:** pick the template, give it a title, and fill it in over as many sittings as you need (**Save draft**). **Finish** checks the needed fields, then sends it to its first signatory, or makes it final.

## Work-for-hire agreements

For freelancers and anyone else you pay to make something: a film, a song, a logo, software. The agreement says what they make, what you pay, and that the work belongs to your business.

1. **Once:** go to **Actions > Templates > New template**, choose **Work-for-hire agreement** and read the wording. Change what doesn't fit, then **Save template**.
2. **For each person:** open their page (a supplier or an employee) or the project's, and choose the template under **Start a document**. Their name, or the project's, is filled in. **Actions > Link to a person or project** adds the other, so it shows on both pages.
3. Fill in the work, the fee, how it is paid and the dates, then **Finish**.
4. **Download PDF**, have them sign it, and add the signed copy under **Attachments** on the document.

**Have a lawyer read the wording before you use it.** It is a starting point, not legal advice. Who owns work made for pay depends on the law and on what was agreed in writing.

## Signing

Signatories are set under **Documents > Actions > Signatories**, each with their title as printed. Each person uploads their own signature (a PNG or JPG on white). A document waiting for you shows under **To sign**: **Sign** adds your name, title, the time and your signature; **Send back** returns it to a draft with your note.

When everyone has signed, the document is **final**: numbered and locked. To change a final document, choose **New version**; the old one is kept.

**If the template changes later:** a document keeps the fields and text it had when it was finished, and prints the same. A draft follows the template until you finish it.

## Downloading

Dates print in words, such as *24 December 2026*.

**Actions > Download PDF** or **Download Word**. A draft prints marked DRAFT.

## The library

**Documents > Actions > Library** keeps files that aren't filled-in templates: policies, contracts, certificates, permits, scanned forms.

- **Folders:** Company, one for each department and project (made for you), and a private file for each employee (seen by HR and the person only). Make folders inside any of them.
- **Who sees what:** a department's folder, its people and head; a project's, those who see projects; Company, everyone (adding there needs Documents: create). Documents: view sees every folder but employee files.
- **New version:** upload over a file and the old one is kept.
- **Expiry:** give a permit or certificate its expiry date; it is flagged and the person who added it, and Documents: manage, are told 30 days before and on the day.
- **Search** by name, tag or note. **Deleted** files are kept 30 days.
- **Storage:** the page shows what you use of your plan's storage.

## On customers, suppliers, employees and projects

A customer's page has **Documents: contracts and letters**, and an employee's page **Documents: letters and contracts**. A supplier's page and a project's page have the same: the documents linked to them, and **Start a document** with a template that fits, already linked.

## Documents to sign on Approvals

A document waiting for your signature also shows on **Approvals > Waiting for me**, under **Also waiting for you**, and you are told in the bell.

## Signing online

A client can sign a finished document from a link, without an account.

1. Finish the document first, so your own side has signed.
2. Open it and choose **Actions > Send to be signed online**. Add each person's name, email and what they sign as.
3. Each gets an email with their own private link. They read the document, enter a code sent to that email, and type or draw their signature. They can also decline and say why.
4. You are told as each person signs. When all have, a **signature page** is added behind the document with who signed, when and from where, and everyone gets the signed copy.

The file they sign is fixed when you send it. To change something, withdraw it, make a new version and send that. In **Settings > Documents** you choose how long links last, whether a code is asked for, typed or drawn signatures, and reminders.

This is an electronic signature. Some documents, such as those about land or wills, may need signing on paper, so ask your lawyer if unsure.
