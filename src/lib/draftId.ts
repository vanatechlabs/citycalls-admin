/**
 * A fresh Mongo-style id made in the browser, so an image can be uploaded
 * (files link to a record id) before the record itself is saved.
 */
export function newDraftId(): string {
  let hex = Math.floor(Date.now() / 1000).toString(16).padStart(8, '0');
  while (hex.length < 24) hex += Math.floor(Math.random() * 16).toString(16);
  return hex;
}
