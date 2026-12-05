/**
 * Opens a PDF in a new tab. The tab is opened synchronously (before the request)
 * so popup blockers allow it, then pointed at the blob once it has loaded.
 */
export const openPdfInNewTab = async (load: () => Promise<Blob>) => {
  const tab = window.open('', '_blank')
  try {
    const url = URL.createObjectURL(await load())
    if (tab) tab.location.href = url
    else window.location.href = url
    setTimeout(() => URL.revokeObjectURL(url), 60_000)
  } catch (error) {
    tab?.close()
    throw error
  }
}
