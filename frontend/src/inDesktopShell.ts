import { useEffect, useState } from "react"

/** Whether Desktop's shell frames this page (it marks the page's <html> data-dimos-framed once the frame has loaded). */
export function useInDesktopShell(): boolean {
    const root = document.documentElement
    const [framed, setFramed] = useState(root.hasAttribute("data-dimos-framed"))
    useEffect(() => {
        const observer = new MutationObserver(() => setFramed(root.hasAttribute("data-dimos-framed")))
        observer.observe(root, { attributes: true, attributeFilter: ["data-dimos-framed"] })
        return () => observer.disconnect()
    }, [])
    return framed
}
