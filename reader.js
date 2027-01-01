// Keep large IndexedDB buffers and Blob construction off the UI thread.
const db = new Promise((resolve, reject) => {
  const r = indexedDB.open("flipbeat-library", 1);
  r.onsuccess = () => resolve(r.result);
  r.onerror = () => reject(r.error);
});
let active;
onmessage = async ({ data: { id, type, token } }) => {
  try {
    const library = await db;
    if (active?.readyState === "pending") active.transaction.abort();
    const r = (active = library
      .transaction("audio")
      .objectStore("audio")
      .get(id));
    r.onsuccess = () => {
      if (active === r) active = null;
      try {
        postMessage({
          token,
          file: r.result && new Blob([r.result], { type }),
        });
      } catch {
        postMessage({ token });
      }
    };
    r.onerror = () => postMessage({ token });
  } catch {
    postMessage({ token });
  }
};
