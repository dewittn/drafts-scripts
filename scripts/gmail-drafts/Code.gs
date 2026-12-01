function doPost(e) {
  const { secret, to, subject, text, html } = JSON.parse(e.postData.contents);
  const saved = PropertiesService.getScriptProperties().getProperty("SECRET");
  if (secret !== saved) return respond({ error: "Not allowed" });

  const draft = GmailApp.createDraft(to, subject, text, { htmlBody: html });
  return respond({ success: true, id: draft.getId() });
}

function respond(result) {
  return ContentService.createTextOutput(JSON.stringify(result))
    .setMimeType(ContentService.MimeType.JSON);
}
