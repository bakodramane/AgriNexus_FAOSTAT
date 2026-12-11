// Save-Data request (P-SH-16): browsers that implement the Network Information API report when the
// reader asked to save data (a data-saver setting). Read once per render; nothing is stored.
interface NetworkInformationLike {
  saveData?: boolean;
}

export function saveDataRequested(): boolean {
  if (typeof navigator === 'undefined') return false;
  const connection = (navigator as Navigator & { connection?: NetworkInformationLike }).connection;
  return connection?.saveData === true;
}
