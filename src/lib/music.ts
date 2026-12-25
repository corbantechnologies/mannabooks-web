/** What a music application can ask besides the name, email and phone, as the API names them. */
export const ASKS: Record<string, string> = {
  company: "Company or production house", address: "Address", country: "Country", registration_number: "ID or registration number", tax_number: "Tax number (KRA PIN)", website: "Website or showreel",
};

export const APPLICATION_TONE: Record<string, "stone" | "green" | "amber" | "red" | "blue"> = { new: "amber", contacted: "blue", nda_sent: "blue", nda_signed: "blue", accepted: "green", declined: "stone" };
