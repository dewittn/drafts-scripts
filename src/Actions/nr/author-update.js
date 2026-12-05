require("modules/cp/templates/AuthorUpdate.js");

const authorUpdate = new AuthorUpdate();
authorUpdate.save().activate().addToPipeline();
