/**
 * The user guides. Each module adds its guide here and a markdown file beside this one.
 * Every guide is shown inside the app (/w/<workspace>/guide); `audience: "internal"` keeps one out of
 * the public guides (/guide), e.g. a guide that only makes sense to signed-in staff.
 */
export interface Guide {
  slug: string;
  title: string;
  summary: string;
  section: string;
  /** The app screen it explains, relative to the workspace (for "Open ..." inside the app). */
  app?: string;
  audience?: "everyone" | "internal";
}

/** The Assistant module is off for everyone: its guide and mentions stay out until NEXT_PUBLIC_ASSISTANT is "on" (and ASSISTANT_ON on the API). */
export const ASSISTANT_ON = process.env.NEXT_PUBLIC_ASSISTANT === "on";

export const GUIDES: Guide[] = ([
  { slug: "getting-started", title: "Getting started", summary: "Create your workspace, choose what you want to do first, and follow the checklist.", section: "Start here" },
  { slug: "workspace-settings", title: "Workspace settings", summary: "Business details, KRA PIN, VAT, modules, financial year and numbering.", section: "Organisation", app: "/settings" },
  { slug: "branches", title: "Branches", summary: "The shops, offices and sites you operate from.", section: "Organisation", app: "/branches" },
  { slug: "crm", title: "CRM: leads, deals and follow-ups", summary: "Track who might buy, your pipeline of deals, and every call and meeting.", section: "CRM", app: "/crm" },
  { slug: "business-inbox", title: "Business inbox", summary: "Send invoices, quotes and LPOs straight into other MannaBooks businesses' books.", section: "Sales", app: "/inbox" },
  { slug: "online-shop", title: "Online shop", summary: "Your own shop page: customers order and pay by M-Pesa or card, with promo codes; orders become cash sales.", section: "Point of sale", app: "/sales/online-orders" },
  { slug: "plan-and-billing", title: "Plan and billing", summary: "The plans, your free trial, paying by M-Pesa, and what happens if a payment is missed.", section: "Organisation", app: "/billing" },
  { slug: "bulk-money", title: "Catch up in bulk", summary: "Record months of past money in and out in one sitting: paid invoices and bills made for you, details added later.", section: "Start here", app: "/sales/payments/bulk" },
  { slug: "my-day", title: "My day", summary: "Your daily checklist on the Overview: what's waiting, the tasks you take for today, and lines of your own.", section: "Start here" },
  { slug: "analytics", title: "Analytics", summary: "What needs attention this month, next month or any dates: sales, quotes waiting, money owed both ways, cash.", section: "Start here", app: "/analytics" },
  { slug: "reports", title: "Reports", summary: "Every report by module: any period, compare, filter, drill down, PDF and Excel, saved views, schedules and custom reports.", section: "Start here", app: "/reports" },
  { slug: "help-and-feedback", title: "Help and requests", summary: "Ask for a feature or a change, report something to fix, or ask a question.", section: "Start here", app: "/help" },
  { slug: "import-and-export", title: "Import and export", summary: "Bring in customers, suppliers, products and opening balances from a spreadsheet; export any list.", section: "Organisation", app: "/data" },
  { slug: "assistant", title: "Assistant", summary: "Ask your books a question, and fill forms in from a photo of a receipt.", section: "Organisation", app: "/assistant" },
  { slug: "company-groups", title: "Company groups", summary: "Several businesses reported together, with sales and loans between them taken out.", section: "Accounting" },
  { slug: "departments", title: "Departments and in-charges", summary: "Departments and their in-charges, department groups under an executive, and stand-ins while someone is away.", section: "Organisation", app: "/departments" },
  { slug: "self-service", title: "My leave and pay", summary: "Your leave days, leave requests and payslips.", section: "People", app: "/me" },
  { slug: "leave", title: "Leave", summary: "Asking for, approving and tracking leave.", section: "People", app: "/leave" },
  { slug: "salary-advances", title: "Salary advances", summary: "Pay staff have earned, paid early and taken back on their next payslips.", section: "People", app: "/advances" },
  { slug: "tasks", title: "Tasks", summary: "Give tasks to yourself, your team or any colleague, due by a date and time, and check them when done.", section: "People", app: "/tasks" },
  { slug: "meetings", title: "Meetings", summary: "Call a meeting for the week, let people pick the times they can make, set the agenda together.", section: "People", app: "/meetings" },
  { slug: "documents", title: "Documents", summary: "Your own templates filled in as numbered documents, signed by signatories, downloaded as PDF or Word.", section: "People", app: "/documents" },
  { slug: "attendance", title: "Attendance", summary: "Clock in and out from your phone, see who's in now, keep the day register, and set your own rules.", section: "People", app: "/attendance" },
  { slug: "attendance-kiosk", title: "Kiosks, PINs and cards", summary: "A shared tablet at the door: staff clock in with their number and PIN, or a card.", section: "People", app: "/attendance/kiosks" },
  { slug: "goals", title: "Goals", summary: "Company, department and personal goals for a month, quarter or year, measured from the books or by milestones.", section: "People", app: "/goals" },
  { slug: "expense-claims", title: "Expense claims", summary: "Claim back what you spent on the business, with a receipt on each line; finance approves and pays back.", section: "People", app: "/expense-claims" },
  { slug: "calendar", title: "Calendar", summary: "One timeline: events, deadlines, leave, paydays, tax dates and holidays.", section: "People", app: "/calendar" },
  { slug: "work-reports", title: "Work reports", summary: "Ask your team for regular reports and repeating tasks, and do your own.", section: "People", app: "/work-reports" },
  { slug: "p9-and-statutory-files", title: "P9 cards and files for KRA, NSSF and SHIF", summary: "P9 cards for the year, and the monthly files to upload.", section: "People", app: "/payroll/p9" },
  { slug: "payroll", title: "Payroll", summary: "PAYE, SHIF, NSSF and Housing Levy, payslips and paying staff.", section: "People", app: "/payroll" },
  { slug: "employees", title: "Employees and self-service", summary: "Staff records, reporting lines and giving staff a login.", section: "People", app: "/employees" },
  { slug: "team-and-roles", title: "Team, roles and access", summary: "Invite people, choose their role, and control what they can do.", section: "People", app: "/team" },
  { slug: "audit-log", title: "Audit log", summary: "See who changed what, and when.", section: "Control", app: "/audit-log" },
  { slug: "customers", title: "Customers", summary: "Who you sell to, what they owe, and their statements.", section: "Sales", app: "/sales/customers" },
  { slug: "client-portfolios", title: "Client portfolios", summary: "Each client's services, prices, your costs and margin, renewals, contracts, and the month's invoice.", section: "Sales", app: "/portfolios" },
  { slug: "products", title: "Products and services", summary: "What you sell, at what price and VAT rate.", section: "Sales", app: "/sales/products" },
  { slug: "catalogues", title: "Catalogues", summary: "Send clients a list of products; they pick, and the quotation writes itself.", section: "Sales", app: "/sales/catalogues" },
  { slug: "quotations", title: "Quotations", summary: "Offer a price, follow it up and turn it into an invoice.", section: "Sales", app: "/sales/quotations" },
  { slug: "invoices", title: "Invoices", summary: "Bill customers on credit, and correct or void invoices.", section: "Sales", app: "/sales/invoices" },
  { slug: "payments", title: "Customer payments", summary: "Record M-Pesa, bank and cash payments against invoices.", section: "Sales", app: "/sales/payments" },
  { slug: "cash-sales", title: "Cash sales", summary: "Sales paid on the spot, with a printed receipt.", section: "Sales", app: "/sales/cash-sales" },
  { slug: "credit-notes", title: "Credit notes", summary: "Returns, overcharges and discounts after the sale.", section: "Sales", app: "/sales/credit-notes" },
  { slug: "debit-notes", title: "Debit notes", summary: "Charge more against an invoice already issued.", section: "Sales", app: "/sales/debit-notes" },
  { slug: "delivery-notes", title: "Delivery notes", summary: "Send goods and get them signed for.", section: "Sales", app: "/sales/delivery-notes" },
  { slug: "recurring-invoices", title: "Recurring invoices", summary: "Rent, retainers and contracts invoiced on a schedule.", section: "Sales", app: "/sales/recurring-invoices" },
  { slug: "reminders", title: "Payment reminders", summary: "Emails to customers before and after invoices fall due.", section: "Sales", app: "/sales/reminders" },
  { slug: "customer-portal", title: "Sharing with customers", summary: "Private links to invoices and statements, with M-Pesa pay.", section: "Sales" },
  { slug: "catalogue", title: "Categories and units", summary: "Group products, set category defaults, and buy and sell in cartons, bags or shots.", section: "Sales", app: "/sales/catalogue" },
  { slug: "price-lists", title: "Price lists", summary: "Wholesale, staff and contract prices for groups of customers.", section: "Sales", app: "/sales/price-lists" },
  { slug: "pos", title: "Point of sale", summary: "Sell at the till, run shifts and count the cash.", section: "Point of sale", app: "/pos" },
  { slug: "gift-vouchers", title: "Gift vouchers", summary: "Sell or give vouchers, spend them at the till or on invoices, and what happens when they expire.", section: "Sales", app: "/sales/gift-vouchers" },
  { slug: "loyalty", title: "Loyalty", summary: "Points, tiers and rewards for returning customers.", section: "Point of sale", app: "/sales/loyalty" },
  { slug: "mpesa", title: "M-Pesa (Daraja)", summary: "Connect your paybill or till for prompts and automatic matching.", section: "Point of sale", app: "/mpesa" },
  { slug: "payment-links", title: "Payment links", summary: "One link, one payment by M-Pesa or card: sales, deposits, donations and gift vouchers.", section: "Sales", app: "/sales/payment-links" },
  { slug: "card-payments", title: "Card payments", summary: "Let customers pay invoices by card from their link, recorded by themselves.", section: "Sales", app: "/card-payments" },
  { slug: "etims", title: "KRA eTIMS", summary: "How documents get signed by KRA, and setting up your device.", section: "Sales", app: "/etims" },
  { slug: "suppliers", title: "Suppliers", summary: "Who you buy from, what you owe and withholding tax.", section: "Purchasing", app: "/purchasing/suppliers" },
  { slug: "sourcing", title: "Approved suppliers and bids", summary: "Approve suppliers per product, take supplier applications, and get bids that become purchase orders.", section: "Purchasing", app: "/purchasing/approved-suppliers" },
  { slug: "purchase-orders", title: "Purchase orders (LPOs)", summary: "Order goods, get them approved and print the LPO.", section: "Purchasing", app: "/purchasing/orders" },
  { slug: "service-orders", title: "Service orders", summary: "Order work from suppliers and confirm it is done.", section: "Purchasing", app: "/purchasing/service-orders" },
  { slug: "goods-received", title: "Goods received", summary: "Record deliveries and put stock into the warehouse.", section: "Purchasing", app: "/purchasing/receipts" },
  { slug: "bills", title: "Bills", summary: "Enter supplier invoices, input VAT and what you owe.", section: "Purchasing", app: "/purchasing/bills" },
  { slug: "payment-vouchers", title: "Payment vouchers", summary: "Approve payments to suppliers before money goes out.", section: "Purchasing", app: "/purchasing/vouchers" },
  { slug: "supplier-payments", title: "Supplier payments", summary: "Payments to suppliers and withholding tax.", section: "Purchasing", app: "/purchasing/payments" },
  { slug: "inventory", title: "Inventory", summary: "Stock levels, average cost, warehouses, transfers and adjustments.", section: "Inventory", app: "/inventory" },
  { slug: "stock-takes", title: "Stock takes", summary: "Count your stock and post the differences.", section: "Inventory", app: "/inventory/stock-takes" },
  { slug: "batches-and-bins", title: "Batches, expiry dates and bins", summary: "Batch numbers, warnings before stock expires, who got which batch, and shelves in a warehouse.", section: "Inventory", app: "/inventory/settings" },
  { slug: "manufacturing", title: "Manufacturing", summary: "Recipes with labour and waste, their cost and margin, production, what to buy, and products made when sold.", section: "Inventory", app: "/manufacturing/production" },
  { slug: "banking", title: "Cash and banking", summary: "Bank, M-Pesa and cash accounts, and moving money between them.", section: "Cash and banking", app: "/banking" },
  { slug: "cash-forecast", title: "Cash forecast", summary: "The weeks when money may run short, and why.", section: "Cash and banking", app: "/banking/projection" },
  { slug: "expenses", title: "Expenses", summary: "Costs paid on the spot, with their VAT.", section: "Cash and banking", app: "/banking/expenses" },
  { slug: "other-income", title: "Other income", summary: "Interest, rent received and other money that isn't a sale.", section: "Cash and banking", app: "/banking/income" },
  { slug: "owners", title: "Owners and directors", summary: "Capital, shares, loans to and from directors, and drawings, with each person's own account.", section: "Cash and banking", app: "/banking/owners" },
  { slug: "bank-reconciliation", title: "Bank reconciliation", summary: "Import statements, match them and prove the books are right.", section: "Cash and banking", app: "/banking" },
  { slug: "chart-of-accounts", title: "Chart of accounts", summary: "The accounts your money is recorded in, and their balances.", section: "Accounting", app: "/accounting/chart" },
  { slug: "journal-entries", title: "Journal entries", summary: "Record, post and reverse entries in the books.", section: "Accounting", app: "/accounting/journals" },
  { slug: "unusual-entries", title: "Unusual entries", summary: "Possible duplicates, prices far above the last one, and expenses bigger than normal.", section: "Accounting", app: "/accounting/unusual-entries" },
  { slug: "voided-documents", title: "Voided documents", summary: "Every cancelled document in one place, and copying one as a new draft.", section: "Accounting", app: "/accounting/voided" },
  { slug: "opening-balances", title: "Opening balances", summary: "Start MannaBooks with the balances you already have.", section: "Accounting", app: "/accounting/opening-balances" },
  { slug: "financial-years", title: "Financial years and months", summary: "Each month's page with its reports and actions; lock finished months and close the year.", section: "Accounting", app: "/accounting/years" },
  { slug: "currencies", title: "Currencies and exchange rates", summary: "Documents, payments and bank accounts in other currencies, rates, and exchange gains and losses.", section: "Accounting", app: "/accounting/currencies" },
  { slug: "tax", title: "Tax", summary: "Income tax from your books, instalments and due dates, and tax files with payments, balances and documents.", section: "Accounting", app: "/accounting/tax" },
  { slug: "tax-certification", title: "Tax certification", summary: "Mark sales and purchases tax certified (eTIMS or ETR) and see who to follow up before filing.", section: "Accounting", app: "/accounting/tax-certification" },
  { slug: "tax-rates", title: "Tax rates", summary: "VAT, withholding taxes and KRA eTIMS codes.", section: "Accounting", app: "/accounting/tax-rates" },
  { slug: "trial-balance", title: "Trial balance", summary: "Every balance on a date, and proof the books balance.", section: "Accounting", app: "/accounting/trial-balance" },
  { slug: "approvals", title: "Approvals", summary: "Approval chains for orders, vouchers, payroll and budgets.", section: "Control", app: "/approvals" },
  { slug: "budgets", title: "Budgets", summary: "Plan the year month by month and compare it with what happened.", section: "Accounting", app: "/accounting/budgets" },
  { slug: "registers", title: "Registers", summary: "Software, licences, insurance, vehicles, equipment and more: who uses them, costs, renewals, repairs, disposal and access.", section: "Organisation", app: "/registers" },
  { slug: "fixed-assets", title: "Fixed assets", summary: "The asset register, depreciation, handovers, QR labels, counts, faults, maintenance and repairs.", section: "Accounting", app: "/accounting/fixed-assets" },
  { slug: "cost-centres", title: "Cost centres and revenue streams", summary: "The profit of a shop, vehicle or programme, and of each product or platform that brings in money.", section: "Accounting", app: "/accounting/cost-centres" },
  { slug: "projects", title: "Projects", summary: "Job costing: the income, costs and profit of each job or contract, by department.", section: "Projects", app: "/projects" },
  { slug: "scoring", title: "Scoring", summary: "Film and media scores from contract to final payment: how it fits together, who can do what, and setting up step by step.", section: "Projects", app: "/scoring" },
  { slug: "scoring-projects-and-cues", title: "Scoring projects and cues", summary: "Starting a project, adding cues from spotting, timecodes, the ledger and board, and client revisions.", section: "Projects", app: "/scoring" },
  { slug: "scoring-songs-and-palettes", title: "Scoring songs and palettes", summary: "Your instrument library, palettes built in layers, songs planned bar by bar in acts, and templates.", section: "Projects", app: "/scoring/library" },
  { slug: "scoring-gates-and-handoffs", title: "Scoring gates and handoffs", summary: "Gate checklists, handing off, accepting or sending back, who accepts, My scoring work and reminders.", section: "Projects", app: "/scoring/my-work" },
  { slug: "scoring-payments-and-client-link", title: "Scoring payments and the client link", summary: "Payment milestones that unlock work, linking invoices, and the client's read-only progress page.", section: "Projects", app: "/scoring" },
  { slug: "scoring-spotting-session", title: "Scoring spotting session", summary: "The score bible, the spotting log with soft and hard spots, and scene briefs.", section: "Projects", app: "/scoring" },
  { slug: "scoring-instalments-and-soundtrack", title: "Scoring instalments and soundtrack", summary: "Paying per finished minute, ISRCs and registrations, and planning the soundtrack album.", section: "Projects", app: "/scoring" },
  { slug: "scoring-client-applications", title: "Scoring applications from clients", summary: "A public page where clients hear your instruments and ask for a score or a song, and the steps from NDA to project.", section: "Projects", app: "/scoring/applications" },
  { slug: "scoring-cue-sheet", title: "Scoring cue sheet", summary: "Cues, lengths, usage, writers and publishers in one sheet for collecting societies, in Excel, CSV or PDF.", section: "Projects", app: "/scoring" },
  { slug: "scoring-stages-setup", title: "Scoring stages setup", summary: "Make the pipeline yours: stages, owners, acceptors, gates, payments and reminders.", section: "Projects", app: "/scoring/stages" },
  { slug: "financial-reports", title: "Financial reports", summary: "Profit and loss, balance sheet, ageing, sales by category and the VAT summary.", section: "Accounting", app: "/accounting/reports" },
] as Guide[]).filter((g) => ASSISTANT_ON || g.slug !== "assistant");

export const PUBLIC_GUIDES = GUIDES.filter((g) => g.audience !== "internal");

export function findGuide(slug: string, internal = false): Guide | undefined {
  return (internal ? GUIDES : PUBLIC_GUIDES).find((g) => g.slug === slug);
}

export function guideSections(guides: Guide[]): string[] {
  return [...new Set(guides.map((g) => g.section))];
}
