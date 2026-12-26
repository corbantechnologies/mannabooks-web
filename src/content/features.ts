/**
 * The /features page: everything MannaBooks does, grouped by the part of the business it serves. Each item links to
 * its guide in src/content/guides. `module` is the plan module (src/lib/plans.ts) for "Included in"; leave it out for
 * what every plan has. Mark recent work `isNew` for the first months after it ships.
 */
import { ASSISTANT_ON } from "@/content/guides";
import {
  BarChart3, Boxes, Building2, CheckCheck, Landmark, type LucideIcon, ReceiptText, ShieldCheck, Smartphone, Store, Users, Wallet,
} from "lucide-react";

/** `module`: when the item is in different plans from the rest of its group. */
export type FeatureItem = { name: string; text: string; guide?: string; isNew?: boolean; module?: string };
export type FeatureGroup = {
  id: string;
  icon: LucideIcon;
  title: string;
  summary: string;
  module?: string;
  items: FeatureItem[];
};

export const FEATURE_GROUPS: FeatureGroup[] = [
  {
    id: "sell", icon: ReceiptText, title: "Sell and get paid", module: "sales",
    summary: "From the first quotation to the money in the bank, with KRA PIN and VAT on every document.",
    items: [
      { name: "Quotations", text: "Send a quotation as a PDF or a link the customer accepts or declines online, then turn it into an invoice in one click.", guide: "quotations" },
      { name: "Shareable catalogues", text: "Share your products by link, PDF or QR code. Clients pick what they want and get a quotation, sent at once or after you check it.", guide: "catalogues", isNew: true },
      { name: "Invoices and payment links", text: "Invoices with their own private link where the customer sees what they owe and pays.", guide: "invoices" },
      { name: "Cash sales", text: "A receipt for money taken on the spot, by cash, M-Pesa, card or bank.", guide: "cash-sales" },
      { name: "Discounts", text: "A percentage or an amount off a line, or off the whole document. The discount is shared over the lines, so KRA sees it on each one.", guide: "invoices", isNew: true },
      { name: "Price lists", text: "Wholesale, contract or member prices that fill in by themselves for the right customers.", guide: "price-lists" },
      { name: "Permission to send offers", text: "Record which customers and leads agreed to receive offers, how and when, and the day anyone asked to stop.", guide: "customers", isNew: true },
      { name: "Customers who are also suppliers", text: "Link a customer to their supplier record and see what each side owes and the net. Set one off against the other, with no money moving.", guide: "bulk-money", isNew: true },
      { name: "Client portfolios", text: "Each client's services in groups and groups inside them, your price and cost, real costs from a linked project, the margin, renewals and contracts, the month's invoice, and 16 reports from planned vs actual profit to cash forecasts.", guide: "client-portfolios", isNew: true },
      { name: "Recurring invoices", text: "Rent, fees, retainers and service charges invoiced every month without lifting a finger.", guide: "recurring-invoices" },
      { name: "Invoice groups", text: "Put a customer's invoices for one job, LPO or month together: one total, one email with every PDF, and one payment spread over them oldest first. Each invoice stays as it is.", guide: "invoices", isNew: true },
      { name: "Statements and reminders", text: "Customer statements and polite payment reminders before and after the due date.", guide: "reminders" },
      { name: "Credit notes and delivery notes", text: "Returns and corrections done properly, and delivery notes customers sign.", guide: "credit-notes" },
      { name: "Other currencies", text: "Invoices, bills, orders, card payments and bank accounts in dollars or any currency, with exchange gains and losses and month-end revaluation done for you.", guide: "currencies", isNew: true },
    ],
  },
  {
    id: "mpesa", icon: Smartphone, title: "M-Pesa and cards", module: "sales",
    summary: "Your own paybill, till and Paystack account, so the money goes straight to you, from invoices or payment links.",
    items: [
      { name: "Payment prompts", text: "Send a prompt to the customer's phone from an invoice or the till. They enter their PIN and it is marked paid.", guide: "mpesa" },
      { name: "Paybill payments that find their invoice", text: "Customers pay with the invoice number as the account number, and the payment matches itself.", guide: "mpesa" },
      { name: "Payment links", text: "A link or QR code that takes one payment by M-Pesa or card, with no invoice: a sale, a deposit, a donation or a gift voucher. Recorded as the right thing in the books.", guide: "payment-links", isNew: true },
      { name: "Card payments", text: "Customers pay invoices by card from their link, through your own Paystack account. Recorded against the invoice, with the fee booked.", guide: "card-payments", isNew: true },
      { name: "No reading SMS", text: "Payments come in from Safaricom, not from screenshots, so nobody has to check messages by hand.", guide: "payments" },
    ],
  },
  {
    id: "till", icon: Store, title: "Till, loyalty and online shop", module: "pos",
    summary: "A fast till for shops, restaurants and salons, and an online shop that uses the same products and stock.",
    items: [
      { name: "Till with shifts", text: "Each cashier opens a shift with a float and counts the drawer at the end. Any shortage shows the same day.", guide: "pos" },
      { name: "Sell by the piece or the carton", text: "Products in several units, each with its own price, taking the right amount out of stock.", guide: "products" },
      { name: "Gift vouchers", text: "Sell vouchers or give them away. They are spent at the till or against an invoice, in parts if needed, and print with a QR code.", guide: "gift-vouchers", isNew: true, module: "sales" },
      { name: "Loyalty points", text: "Customers earn points as they buy and spend them as a discount at the till, with tiers for your best regulars.", guide: "loyalty" },
      { name: "Online shop", text: "Your own shop page for pickup or delivery orders, paid by M-Pesa, card or on delivery.", guide: "online-shop" },
    ],
  },
  {
    id: "stock", icon: Boxes, title: "Buy and keep stock", module: "inventory",
    summary: "From the LPO to the shelf, with stock valued at average cost in every warehouse.",
    items: [
      { name: "Purchase orders (LPOs)", text: "Orders to suppliers that can go up an approval chain before they are sent.", guide: "purchase-orders" },
      { name: "Goods received and bills", text: "Record deliveries against the LPO, then the supplier's bill, with withholding tax worked out.", guide: "goods-received" },
      { name: "Payment vouchers", text: "Supplier payments prepared, approved and paid, with the vouchers to file.", guide: "payment-vouchers" },
      { name: "Stock in every warehouse", text: "Average cost, transfers between warehouses and branches, and low-stock warnings.", guide: "inventory" },
      { name: "Stock takes", text: "Count what is on the shelf and see the difference in quantity and value before you post it, reported against a cost centre if you like.", guide: "stock-takes" },
      { name: "Approved suppliers and bids", text: "Several approved suppliers per product, a public page for suppliers to apply, and requests for quotation they bid on from a link. The winning bid becomes the order.", guide: "sourcing", isNew: true },
      { name: "Supplier documents and scorecard", text: "Each supplier's certificates and permits with expiry reminders, and a score from deliveries on time and in full, bids answered and papers in date.", guide: "sourcing", isNew: true },
      { name: "Recipes and production", text: "Dishes, drinks and manufactured goods costed from ingredients, waste, labour and overheads, with the price for the margin you want. Shortages become a purchase order.", guide: "manufacturing", isNew: true },
      { name: "Batches, expiry dates and bins", text: "The earliest expiry is sold first, expired stock is held back, and you can see who got each batch and which shelf the rest is on.", guide: "batches-and-bins", isNew: true },
      { name: "Recipe versions and longer production", text: "Every change to a recipe is kept and can be brought back. Orders can run over several days, with their cost held as work in progress.", guide: "manufacturing", isNew: true },
      { name: "Add many products at once", text: "A full page to type or paste a long list of products, instead of one at a time.", guide: "products", isNew: true },
    ],
  },
  {
    id: "money", icon: Landmark, title: "Cash and banking", module: "banking",
    summary: "Every bank, M-Pesa and cash account in the books, reconciled month by month.",
    items: [
      { name: "Bank, M-Pesa and cash accounts", text: "Balances that move with every sale, bill and payslip.", guide: "banking" },
      { name: "Catch up in bulk", text: "Record months of past money in and out in one sitting. Each sale becomes a paid invoice and each purchase a paid bill, new customers and suppliers are added as you go, and the details can be added later.", guide: "bulk-money", isNew: true },
      { name: "Each account's transactions", text: "Newest first, filtered by dates, money in or out and type. Open any one to see where the money went, record money in, out or a transfer, and export or print the statement.", guide: "banking", isNew: true },
      { name: "Statement import and reconciliation", text: "Bring in any bank's or M-Pesa's statement, or fill our template. The obvious lines match the books by themselves; match the rest and close the month. Matched transactions are protected.", guide: "bank-reconciliation" },
      { name: "Bank lines that pay invoices and bills", text: "Say a line on the statement is from a customer or to a supplier, and it pays what they owe or are owed and matches the line in one go.", guide: "bank-reconciliation", isNew: true },
      { name: "Weekly cash forecast", text: "The weeks when money may run short, from unpaid invoices, bills, payroll and how late each customer usually pays.", guide: "cash-forecast", isNew: true },
      { name: "Expenses and other income", text: "Rent, fuel and small costs with their VAT, one at a time or a week of them in bulk, and income that isn't a sale.", guide: "expenses" },
      { name: "Owners and directors", text: "Capital and shares kept apart, director loans either way, and drawings, with a running account for each person. Record a month of their money in bulk.", guide: "owners", isNew: true },
      { name: "Share register and loan interest", text: "Who holds how many shares on any date, with transfers and certificates, and monthly interest on directors' loans worked out for you.", guide: "owners", isNew: true },
    ],
  },
  {
    id: "people", icon: Wallet, title: "Payroll and people", module: "people",
    summary: "Kenyan payroll that is right every month, attendance and shifts, and goals for everyone, for permanent staff and casual workers alike.",
    items: [
      { name: "PAYE, SHIF, NSSF and Housing Levy", text: "Worked out for you, with the remittance schedules and payslips staff open on their phones.", guide: "payroll" },
      { name: "P9 cards and monthly files", text: "P9 cards for everyone, and the monthly files to upload to KRA, NSSF and SHA, with missing numbers pointed out first.", guide: "p9-and-statutory-files", isNew: true },
      { name: "Casual and waged workers", text: "Pay by the month, the day or the hour, in casual pay runs whenever you need one. Monthly casuals too.", guide: "payroll", isNew: true },
      { name: "Statutory deductions per person", text: "Choose for each person which of PAYE, NSSF, SHIF and the Housing Levy apply.", guide: "payroll", isNew: true },
      { name: "Salary advances", text: "Staff ask from their phone, supervisors recommend, finance approves and pays, and it comes off the next payslips by itself. Casuals draw only pay already earned.", guide: "salary-advances", isNew: true },
      { name: "Leave, working week and holidays", text: "Leave balances that count only working days, using your working week and Kenya's public holidays.", guide: "leave", isNew: true },
      { name: "Staff self-service", text: "Staff update their own contact details; changes to bank or M-Pesa details wait for HR to approve.", guide: "self-service", isNew: true },
      { name: "Tasks", text: "Give a task to yourself, your team or any colleague, due by a date and time, with a priority, in progress, done and your check. Overdue tasks are flagged within the hour. Mark a task waiting on someone, ask for more time, or ask for a file back. Sort tasks into your own groups, and start a whole list from a template for a new employee or month-end.", guide: "tasks", isNew: true },
      { name: "Work reports", text: "Ask for weekly or monthly reports, and set repeating tasks, with reminders, review and an overdue list. Admins can set them up for someone else.", guide: "work-reports" },
      { name: "Meetings", text: "Call a meeting for the week and offer a few times. People tick the ones they can make and add their own agenda points, and you pick the time that suits most.", guide: "meetings", isNew: true },
      { name: "Documents (extra module)", text: "Your own templates for minutes, ledgers, contracts and letters, built on screen or uploaded from the Word files you already use, with a ready work-for-hire agreement to start from, signed by your signatories and downloaded as PDF or Word, plus a document library with versions and expiry reminders. Free until 31 January 2027.", guide: "documents", isNew: true },
      { name: "Signing online", text: "Clients read and sign a document from a private link, checked by a code sent to their email, and everyone gets the signed copy.", guide: "documents", isNew: true },
      { name: "Employee summary", text: "Everyone you look after side by side for a month: clock-ins and attendance, leave, work reports, tasks and goals.", guide: "employees", isNew: true },
      { name: "Kiosks, PINs and cards", text: "A shared tablet at the door for shops, sites and staff without a phone: they type a staff number and PIN, or tap a card.", guide: "attendance-kiosk", isNew: true },
      { name: "Attendance", text: "Staff clock in and out from their own phone, even with no connection, checked against your workplaces if you want, with breaks, each on their own time zone, so teams in different countries work to their own hours. See who's in now, keep the day register, and approve corrections. Grace, alerts and extra hours are your own rules. Free on every paid plan until the end of 2026.", guide: "attendance", isNew: true },
      { name: "Shifts and rotas", text: "Day, night or flexible shifts, with people put on them from one date to another. Night shifts run past midnight, and a two-week rota shows who works when.", guide: "attendance", isNew: true },
      { name: "Attendance into payroll", text: "Months closed and approved by HR give the days and hours worked to casual pay and salary advances, with extra hours at your own rates.", guide: "payroll", isNew: true },
      { name: "Goals", text: "Company, department and personal goals for a month, quarter or year, measured straight from the books or by milestones and check-ins.", guide: "goals", isNew: true },
      { name: "Expense claims", text: "Staff claim back what they spent, with a receipt on each line. Finance approves and pays it back.", guide: "expense-claims" },
      { name: "Company calendar", text: "Events, deadlines, leave, paydays, tax dates, client renewals and public holidays on one timeline.", guide: "calendar" },
    ],
  },
  {
    id: "control", icon: CheckCheck, title: "Approvals, budgets and departments", module: "control",
    summary: "Spending goes up the chain before it counts, and every department knows its numbers.",
    items: [
      { name: "Approval chains", text: "Orders, vouchers, payroll and budgets approved by the right people, by amount.", guide: "approvals" },
      { name: "Budgets month by month", text: "For the whole business, a department, a cost centre or a project, compared with the actual figures every month.", guide: "budgets" },
      { name: "Unusual entry alerts", text: "A bill entered twice, a price far above the last one or an expense much bigger than normal is pointed out before it is saved.", guide: "unusual-entries", isNew: true },
      { name: "Department budgets", text: "Department heads draft their own budget and send it to finance, who approve it.", guide: "budgets", isNew: true },
      { name: "My department", text: "A page for each head: their people, leave waiting, the department's money against its budget, and late reports.", guide: "departments", isNew: true },
      { name: "Stand-ins and department groups", text: "Name someone to be in charge while you are on leave: your team, approvals and work, for those dates. Group departments under an executive head.", guide: "departments", isNew: true },
      { name: "Cost centres, projects and revenue streams", text: "Tag sales and costs to a branch, crop, vehicle, job or product line and see the profit of each. Bring past documents into a project in a few clicks.", guide: "projects", module: "projects", isNew: true },
      { name: "Contract stages with sign-off", text: "Split a contract into stages, such as 30% on design. Each is signed off by the right person, with the client's name if you want it, then invoiced for its share.", guide: "projects", module: "projects", isNew: true },
      { name: "Fixed assets", text: "A register of vehicles, computers and equipment, with monthly depreciation and the gain or loss when you sell.", guide: "fixed-assets" },
      { name: "Asset management (extra module)", text: "Every laptop, lorry and generator: where it is, a light that shows if it is healthy, faulty or being repaired, who confirmed they have it, QR labels and counts, faults staff report from their phone, servicing by date or km, and what each costs to keep.", guide: "fixed-assets", isNew: true },
      { name: "Journals that repeat", text: "Recharges, accruals and prepaid costs entered by themselves each month, posted or as drafts to check, with accruals reversed the next day.", guide: "journal-entries", isNew: true },
      { name: "Registers", text: "Software and subscriptions, licences, insurance, vehicles or any list of your own: who uses each, seats, cost, renewal reminders, and staff asking for access.", guide: "registers", isNew: true },
      { name: "Scoring", text: "Film and media scores from contract to final payment: film stages, every cue through its own stages, gate checklists, handoffs and acceptance, payments that unlock work, and a cue sheet for collecting societies. Build palettes in layers from your own instruments, change them part by part along the cue's timeline, and songs in sections of bars. Clients can hear your instruments and apply online.", guide: "scoring", isNew: true },
    ],
  },
  {
    id: "reports", icon: BarChart3, title: "Reports and analytics", module: "sales",
    summary: "Accounts that are always up to date, because every document posts to the books as it happens.",
    items: [
      { name: "Business analytics", text: "One page for today: sales against last month, money in, what is overdue or due soon, and quotes waiting.", guide: "analytics", isNew: true },
      ...(ASSISTANT_ON ? [{ name: "Ask your books", text: "Type \"Who owes me the most?\" and get an answer with links to the figures. An extra module that also reads receipts into your forms.", guide: "assistant", isNew: true }] : []),
      { name: "Financial statements", text: "Profit and loss, balance sheet and trial balance, by month, branch, department or project.", guide: "financial-reports" },
      { name: "Who owes you, and what you owe", text: "Aged receivables and payables, with statements to send.", guide: "financial-reports" },
      { name: "VAT summary", text: "Output and input VAT for the month, ready for your return.", guide: "tax-rates" },
      { name: "Excel and PDF", text: "Print any report, or export it to Excel for your accountant.", guide: "import-and-export" },
    ],
  },
  {
    id: "kenya", icon: ShieldCheck, title: "Made for Kenya",
    summary: "Built around KRA, Safaricom and the deductions you deal with every month, not adapted from somewhere else.",
    items: [
      { name: "KRA PIN and VAT", text: "On every document, with VAT inclusive or exclusive prices and zero-rated and exempt items.", guide: "tax-rates" },
      { name: "Withholding tax", text: "Withholding VAT and income tax on supplier payments, and what customers withhold from you.", guide: "supplier-payments" },
      { name: "KRA eTIMS", text: "Signing of invoices and receipts, switching on once KRA approves MannaBooks.", guide: "etims" },
    ],
  },
  {
    id: "team", icon: Users, title: "Your team and your businesses",
    summary: "Give each person the access their job needs, and run more than one business from one sign-in.",
    items: [
      { name: "Roles and permissions", text: "Owners, accountants, sales, cashiers, store managers and HR, or roles of your own.", guide: "team-and-roles" },
      { name: "Access limited to a department", text: "Someone who works for one department sees only its documents, reports and budgets.", guide: "departments" },
      { name: "Audit log", text: "Every change recorded: who, what and when.", guide: "audit-log" },
      { name: "Your logo on everything", text: "Upload your logo once and it shows on documents, PDFs, the online shop and customer links.", guide: "workspace-settings", isNew: true },
      { name: "CRM", text: "Leads, deals and follow-ups, turning into quotations when you win.", guide: "crm", module: "crm" },
      { name: "Import and export", text: "Bring in customers, products and opening balances from a spreadsheet.", guide: "import-and-export" },
    ],
  },
  {
    id: "groups", icon: Building2, title: "Groups of companies", module: "company_groups",
    summary: "For owners and accountants with several companies.",
    items: [
      { name: "Start a group from the main company", text: "Open the company that leads the others, tick your other businesses, and the group is ready.", guide: "company-groups", isNew: true },
      { name: "One sign-in for every business", text: "Switch between companies, or between your clients' books, in one click.", guide: "company-groups" },
      { name: "Intercompany transactions", text: "Sales, loans and repayments between companies posted on both sides at once.", guide: "company-groups" },
      { name: "Consolidated reports", text: "Profit and loss and balance sheet for the whole group.", guide: "company-groups" },
      { name: "Business inbox", text: "Send invoices and orders straight into another MannaBooks business's inbox.", guide: "business-inbox" },
    ],
  },
];

/** The landing page's short overview: one card per group, linking to its section. */
export const FEATURE_HIGHLIGHTS = ["sell", "mpesa", "till", "stock", "money", "people", "control", "reports"];
