export const guides = [
  {
    slug:"save-selected-text", title:"How to save selected text with the original link",
    intro:"Use the right-click menu to keep a quote and its source together in Chrome, Edge or Firefox.",
    steps:[
      ["Choose what to keep","Open Quick Notes and go to Settings → Context. Turn on Include Page Context if you want to save the page title and URL. Turn it off before clipping a page with private information in its address."],
      ["Clip the passage","Select a sentence on a regular web page, right-click it and choose Save to Quick Notes. If a folder submenu appears, choose the general save action. Check Inbox for the new note."],
      ["Give the quote a useful title","Open the note and replace the first line with a title you will recognize. Keep the original text in the body. If you enabled context, check the source above the title before closing the tab."]
    ]
  },
  {
    slug:"side-panel", title:"Take notes in the Chrome, Edge or Firefox side panel",
    intro:"Keep an editor beside the page while working through a tutorial or comparing sources.",
    steps:[
      ["Make space for your notes","Open a regular web page. Click the Quick Notes icon, then the side panel button beside the name. If the button is missing, check that your desktop browser supports extension side panels."],
      ["Work through the page","Start a new note, type a title and add a task for each instruction you need to try. Check off the tasks as you go. Close the editor to see the list again."],
      ["Return to a source","Open the original page and use This page to find notes saved with its URL. Notes created without page context are still available in Notes. Use the popup from the toolbar if the panel is unavailable."]
    ]
  },
  {
    slug:"offline-notepad", title:"Use an offline notepad without signing in",
    intro:"Quick Notes keeps writing and reading available in the browser profile where you installed it.",
    steps:[
      ["Prepare before going offline","Install the extension while connected. Pin it to the toolbar and create a note. The suggested shortcut is Ctrl+Shift+Q. If another action owns it, use the toolbar or change the browser shortcut."],
      ["Write on the same device","Open the same profile when offline. You can edit, pin and organize tasks without creating an account. A saved source is a link, so its web page might still need the internet."],
      ["Plan for a new device","There is no automatic cloud sync. Export a JSON file and keep it somewhere safe before switching profiles. Purchases, license checks and restoring Pro can require a connection."]
    ]
  },
  {
    slug:"backup", title:"Back up browser notes and move them to a new profile",
    intro:"Use a JSON file for restoring notes. Choose Markdown or plain text when you only need a readable copy.",
    steps:[
      ["Download the backup","Open Settings → Backup & export → Download full backup (JSON). Save the file in a location that survives removing the browser profile. Treat it as sensitive because it contains your writing."],
      ["Know what travels","The JSON backup includes current notes, tasks and folders. Trash and version history stay on the original device. Local Pro snapshots also stay in that profile."],
      ["Check the result","In your destination profile, install Quick Notes and use Import JSON backup. Open a few notes and compare their tasks before removing anything from the old profile. Export again after important edits."]
    ]
  },
  {
    slug:"research", title:"Turn research quotes into a reading checklist",
    intro:"Keep the source, your interpretation and the next step in one browser note.",
    steps:[
      ["Capture one finding per note","For a study on memory, clip the sentence that describes the result. Keep page context on for the source link. Add your own summary on a separate line."],
      ["Make a checkable task","Use Add task for a concrete next step such as “Check the size of the control group”. For follow-up reading, set a reminder and allow browser notifications."],
      ["Review your Inbox","Mark the note done after reviewing it. Pin the most useful source. Export your current work as Markdown when you start drafting the paper and keep a separate JSON backup."]
    ]
  }
];
