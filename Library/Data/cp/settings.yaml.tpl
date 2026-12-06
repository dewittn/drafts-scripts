---
dirPrefix: cp/
uiSettingsFile: ui.json
draftLogUUID: F59242F5-8096-44A6-B8DC-529DA4082AAC
defaultTable: Content
defaultWorkspace: Content Pipeline
recentDocsFile: recentRecords.json
defaultTag:
  Content: Pipeline
  Test Table: Testing
destinations:
  destinationsFile: destinations.json
  errorMessage2: "Error: A destination was not selected."
  menuPicker:
    name: destination
    label: Destination
  menuSettings:
    menuTitle: "Choose destination:"
    menuMessage: Please select a destination for
    menuItems:
      - type: button
        data:
          name: "Ok"
          value: "ok"
statuses:
  selectStatus:
    menuSettings:
      menuTitle: "Choose Status:"
      menuMessage: Please select a status
  statusList:
    - Developing
    - Drafting
    - Writing
    - Editing
    - Polishing
    - On Deck
    - Not Publishing
nocodb:
  defaultPriority: Low
  defaultFields:
    - Title
    - Status
    - Destination
    - UlyssesID
    - DraftsID
    - Slug
    - Link
    - docID
    - docIDType
documentFactory:
  promptForDocID:
    menuSettings:
      menuTitle: Enter
      menuMessage: "Enter the unique identifier of the document you wand to add:"
      menuItems:
        - type: button
          data:
            name: OK
            value: ok
            isDefault: true
        - type: textField
          data:
            name: docID
            label: ""
  ulyssesDoc:
    excerptText: This is a placeholder for the excerpt!!
    draftsCallbackData:
      baseURL: "drafts://x-callback-url/"
      runActionParams: runAction?action=
      uuidParams: "&text="
    pipelineLinks:
      - linkText: "Content Pipeline: Update Status"
        actionName: updateStatusWithUlyssesID
      - linkText: "Content Pipeline: Sync Status"
        actionName: syncStatusWithUlyssesID
  draftsDoc:
    createNewDraft:
      menuSettings:
        menuTitle: Working title?
        menuMessage: "Please enter a working title for your draft (no markdown):"
        menuItems:
          - type: button
            data:
              name: Developing
              value: Developing
              isDefault: true
          - type: button
            data:
              name: Drafting
              value: Drafting
          - type: textField
            data:
              name: workingTitle
              label: ""
              initialText: ""
welcome:
  errorMessage: Record for this post is missing in the database.
  menuPicker:
    name: recent
    label: Recently Used Content
  menuSettings:
    menuTitle: Welcome to the Content Pipeline
    menuMessage: What content would you like to work with?
    menuItems:
      - type: button
        data:
          name: Open Selected Content
          value: openDoc
          isDefault: true
      - type: button
        data:
          name: Update Selected Content
          value: modifyActiveDoc
      - type: button
        data:
          name: Delete Selected Content
          value: deleteContent
      - type: button
        data:
          name: Use Current Draft
          value: useCurrentDraft
      - type: button
        data:
          name: Create or Add Content
          value: addContent
      - type: button
        data:
          name: Select Other Content
          value: selectDocByStatus
openDoc:
  docNotFound: "Error: A valid document cannot be found!"
  recentDocsNotSaved: "Warning: Recent documents was not saved!"
useCurrentDraft:
  menuSettings:
    menuTitle: Modify Current Draft
    menuMessage: What would you like to do?
    menuItems:
      - type: button
        data:
          name: Add Current Draft to Pipeline
          value: addDocToPipeline
      - type: button
        data:
          name: Update Status of Current Draft
          value: updateStatusOfDoc
      - type: button
        data:
          name: Convert Draft to Other Document
          value: convertDraft
      - type: button
        data:
          name: Delete...
          value: deleteContent
      - type: button
        data:
          name: << Back
          value: welcome
          isDefault: true
delContent:
  menuSettings:
    menuTitle: Delete
    menuMessage: "What would you like to remove for: "
    menuItems:
      - type: button
        data:
          name: Remove from Recent
          value: recent
      - type: button
        data:
          name: Remove from Pipeline (and Recent)
          value: pipeline
      - type: button
        data:
          name: Delete Document (and Pipeline and Recent)
          value: document
  confirmSettings:
    menuTitle: Are you sure?
    messages:
      pipeline: The database record will be deleted and cannot be recovered.
      document: The document goes to the trash and its database record is deleted. The record cannot be recovered.
  successMessages:
    recent: Removed from Recent.
    pipeline: Removed from the Pipeline and Recent.
    document: Deleted, and removed from the Pipeline and Recent.
addContent:
  menuSettings:
    menuTitle: Add Document to Pipeline
    menuMessage: "Select the kind of document would you like to add:"
    menuItems:
      - type: button
        data:
          name: Create New Draft
          value: createNewDoc
      - type: button
        data:
          name: Add from Ulysses Sheet ID
          value: addSheetToPipeline
addDocToPipeline:
  successMessage: Document was added to the Content Pipeline.
  errorMessage: "Error: Document could not be added to the Content Pipeline!"
  docExistsMessage: Document already exists in the Content Pipeline.
  missingDestination: "The destination is missing from this draft. NocoDB's destination is picked below: press Ok to put it back on the draft, or pick another to change it in NocoDB too."
  infoMessage: Document will not be added to the Content Pipeline
  menuSettings:
    menuTitle: Add to Pipeline
    menuMessage: "This document is not in the Content Pipeline. Add it now?"
convertDraft:
  recentDocsNotSaved: "Warning: Recent documents was not saved!"
  missingDestination: "The destination is missing from this draft. NocoDB's destination is picked below: press Ok to convert it there, or pick another."
modifyActiveDoc:
  errorMessage: Could not find a document with that ID!
  errorMessage2: "modifyActiveDoc: Pipeline could not be updated!"
  menuSettings:
    menuTitle: Choose Action
    menuMessage: |
      What action would you like to perform on:
    menuItems:
      - type: button
        data:
          name: Update Status of Document
          value: updateStatusOfDoc
      - type: button
        data:
          name: Open Document
          value: openDoc
      - type: button
        data:
          name: << Back
          value: selectDocByStatus
          isDefault: true
updateStatusOfDoc:
  missingDocument: "Error! The document could not be loaded. "
  errorMessage2: "Error! Title of recent record is missing. "
  successMessage: "Success! Status has been updated to: "
  missingDestination: "The destination is missing from this draft. NocoDB's destination is picked below: press Ok to keep it and save the new status, or pick another."
  menuSettings:
    menuTitle: Choose New Status
    menuMessage: "The current status of "
getPublishedPostURL:
  menuSettings:
    menuTitle: Select Content
    menuMessage: "Please pick content to work with:"
    menuItems:
      - type: button
        data:
          name: Select
          value: select
          isDefault: true
      - type: button
        data:
          name: Choose a different year
          value: getPublishedPostURL
  menuPicker:
    name: recordIndex
    label: ""
selectDocByStatus:
  menuSettings:
    menuTitle: Select Content
    menuMessage: "Please pick content to work with:"
    menuItems:
      - type: button
        data:
          name: Open Content
          value: openDoc
      - type: button
        data:
          name: Update Status of Content
          value: updateStatusOfDoc
      - type: button
        data:
          name: Delete...
          value: deleteContent
      - type: button
        data:
          name: << Back
          value: selectDocByStatus
          isDefault: true
  menuPicker:
    name: recordIndex
    label: ""
selectYear:
  infoMessage: ""
  menuSettings:
    menuTitle: Choose Year
    menuMessage: Please Select a different Year
    menuItems:
      - type: picker
        data:
          name: year
          label: ""
          columns:
            - - "2023"
              - "2022"
              - "2021"
              - "2020"
      - type: button
        data:
          name: OK
          value: ok
          isDefault: true
