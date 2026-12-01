function doPost(e) {
  const { secret, to, cc, subject, text, html } = JSON.parse(e.postData.contents);
  const saved = PropertiesService.getScriptProperties().getProperty("SECRET");
  if (secret !== saved) return respond({ error: "Not allowed" });

  const draft = GmailApp.createDraft(to, subject, text, { htmlBody: html, cc: cc || "" });
  return respond({ success: true, id: draft.getId(), cc: cc || "" });
}

function respond(result) {
  return ContentService.createTextOutput(JSON.stringify(result))
    .setMimeType(ContentService.MimeType.JSON);
}
