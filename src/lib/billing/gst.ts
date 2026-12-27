/**
 * GST on inclusive prices (pure, unit tested). Prices shown to learners include GST at 18%.
 * Intra-state supply (same state code): CGST + SGST, each half of the tax.
 * Inter-state supply: IGST. All amounts are integers in paise.
 * See DECISIONS.md D-058. SAC code and rate must be confirmed by a chartered accountant.
 */

export const GST_RATE_PERCENT = 18;

export type GstSplit = { taxablePaise: number; cgstPaise: number; sgstPaise: number; igstPaise: number; totalPaise: number; rate: number };

export function splitInclusiveGst(totalPaise: number, supplierStateCode: string, placeOfSupplyStateCode: string, rate = GST_RATE_PERCENT): GstSplit {
  if (!Number.isInteger(totalPaise) || totalPaise < 0) throw new RangeError("total must be a non-negative integer of paise");
  if (!/^[0-9]{2}$/.test(supplierStateCode) || !/^[0-9]{2}$/.test(placeOfSupplyStateCode)) throw new RangeError("state codes are two digits");
  const taxable = Math.round(totalPaise / (1 + rate / 100));
  const tax = totalPaise - taxable;
  if (supplierStateCode === placeOfSupplyStateCode) {
    const cgst = Math.floor(tax / 2);
    return { taxablePaise: taxable, cgstPaise: cgst, sgstPaise: tax - cgst, igstPaise: 0, totalPaise, rate };
  }
  return { taxablePaise: taxable, cgstPaise: 0, sgstPaise: 0, igstPaise: tax, totalPaise, rate };
}

/** Invoice number in the form SE/2026-27/000123 (Indian financial year, April to March). */
export function invoiceNumber(seq: number, date: Date): string {
  if (!Number.isInteger(seq) || seq < 1) throw new RangeError("sequence starts at 1");
  const y = date.getUTCMonth() >= 3 ? date.getUTCFullYear() : date.getUTCFullYear() - 1;
  const fy = `${y}-${String((y + 1) % 100).padStart(2, "0")}`;
  return `SE/${fy}/${String(seq).padStart(6, "0")}`;
}

/** Indian state and union territory codes used on GST invoices (subset for the sign-up form). */
export const STATE_CODES: Array<[string, string]> = [
  ["07", "Delhi"], ["06", "Haryana"], ["08", "Rajasthan"], ["09", "Uttar Pradesh"], ["10", "Bihar"],
  ["19", "West Bengal"], ["20", "Jharkhand"], ["21", "Odisha"], ["23", "Madhya Pradesh"], ["24", "Gujarat"],
  ["27", "Maharashtra"], ["29", "Karnataka"], ["32", "Kerala"], ["33", "Tamil Nadu"], ["36", "Telangana"],
  ["37", "Andhra Pradesh"], ["03", "Punjab"], ["02", "Himachal Pradesh"], ["01", "Jammu and Kashmir"],
  ["05", "Uttarakhand"], ["18", "Assam"], ["22", "Chhattisgarh"], ["30", "Goa"], ["16", "Tripura"],
  ["17", "Meghalaya"], ["13", "Nagaland"], ["14", "Manipur"], ["15", "Mizoram"], ["11", "Sikkim"],
  ["12", "Arunachal Pradesh"], ["04", "Chandigarh"], ["31", "Lakshadweep"], ["35", "Andaman and Nicobar Islands"],
  ["38", "Ladakh"], ["26", "Dadra and Nagar Haveli and Daman and Diu"], ["28", "Andhra Pradesh (old)"],
];
