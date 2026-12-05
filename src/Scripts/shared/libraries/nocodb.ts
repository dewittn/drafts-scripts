if (typeof DraftsUI == "undefined") require("shared/libraries/DraftsUI.js");

// ***************
// * NocoDB Class
// ***************
class NocoDB {
  static endPointDomain = "app.nocodb.com";
  static filesPath = "/Library/Data";
  declare ["constructor"]: typeof NocoDB;

  #apiToken: string;
  #defaultBaseID: string;

  constructor() {
    this.#authorize();
  }

  get endPointDomain(): string {
    return this.constructor.endPointDomain;
  }

  get filesPath(): string {
    return this.constructor.filesPath;
  }

  get apiToken(): string {
    return this.#apiToken;
  }

  base(baseID: string = this.#defaultBaseID): NocoBase {
    return new NocoBase(this, baseID);
  }

  #authorize(): void {
    let credential = Credential.create("NocoDB", "NocoDB API");
    credential.addPasswordField("api_token", "API Token");
    credential.addTextField("baseID", "Default Base ID");
    credential.addTextField("endpoint_domain", "Endpoint Domain");
    credential.authorize();
    this.#apiToken = credential.getValue("api_token");
    this.#defaultBaseID = credential.getValue("baseID");

    const customEndpoint = credential.getValue("endpoint_domain");
    if (customEndpoint && customEndpoint.trim() !== "") {
      this.constructor.endPointDomain = customEndpoint.trim();
    }
  }

}

// ***************
// * NocoBase Class
// ***************
class NocoBase {
  #nocodb: NocoDB;
  #baseID: string;

  constructor(nocodb: NocoDB, baseID: string) {
    this.#nocodb = nocodb;
    this.#baseID = baseID;
  }

  get baseID(): string {
    return this.#baseID;
  }

  table(tableID: string): NocoTable {
    return new NocoTable(this.#nocodb, this, tableID);
  }
}

// ***************
// * NocoTable Class
// ***************
class NocoTable {
  #nocodb: NocoDB;
  #base: NocoBase;
  #tableData: Settings;
  #tableID: string;
  #params: NocoParams = {};
  #records: NocoRecord[] = [];
  #sort: unknown[] = [];
  #debug = false;
  #error = false;
  #errorMessage = "";

  declare ["constructor"]: typeof NocoTable;

  static errorCodes: Record<number, string> = {
    400: "Bad Request",
    401: "Unauthorized",
    402: "Payment Required",
    403: "Forbidden",
    404: "Not Found",
    413: "Request Entity Too Large",
    422: "Invalid Request",
    500: "Internal Server Error",
    502: "Bad Gateway",
    503: "Service Unavailable",
  };

  constructor(nocodb: NocoDB, base: NocoBase, tableName: string) {
    this.#nocodb = nocodb;
    this.#base = base;
    this.#tableData = new Settings("cp/tables.json", base.baseID);
    this.#tableID = this.#tableData.load(tableName) as string;
  }

  // *******
  // Property Methods
  // *******
  get records(): NocoRecord[] {
    return this.#records;
  }

  get firstRecord(): NocoRecord | undefined {
    return this.#records[0];
  }

  get tableID(): string {
    return this.#tableID;
  }

  get params(): NocoParams {
    return this.#params;
  }

  get debug(): boolean {
    return this.#debug;
  }
  set debug(value: boolean) {
    this.#debug = value;
  }

  get errorCodes(): Record<number, string> {
    return this.constructor.errorCodes;
  }

  get endPointDomain(): string {
    return this.#nocodb.endPointDomain;
  }

  get baseID(): string {
    return this.#base.baseID;
  }

  get error(): boolean {
    return this.#error;
  }

  get errorMessage(): string {
    return this.#errorMessage;
  }

  // *********
  // Filter Functions
  // *********

  fields(value: string | string[]): this {
    if (typeof value === "string") value = value.split(",");
    if (Array.isArray(value)) {
      this.#params["fields"] = value.join(",");
    }
    return this;
  }

  where(value: string): this {
    if (typeof value === "string") this.#params["where"] = value;
    return this;
  }

  limit(value: number | string): this {
    if (typeof value === "number") value = value.toString();
    if (typeof value === "string") this.#params["limit"] = value;
    return this;
  }

  offset(value: number | string): this {
    if (typeof value === "number") value = value.toString();
    if (typeof value === "string") this.#params["offset"] = value;
    return this;
  }

  viewId(value: string): this {
    if (typeof value === "string") this.#params["viewId"] = value;
    return this;
  }

  sort(sortObj: RecordSort | RecordSort[] | undefined): this | undefined {
    if (sortObj == undefined) return;

    this.#params["sort"] = JSON.stringify(sortObj);
    return this;
  }

  // *********
  // GET Functions
  // *********
  select(params: NocoParams = this.#params): NocoRecord[] {
    const response = this.#makeHTTPRequest({
      method: "GET",
      parameters: params,
    });
    if (response.success) {
      response.responseData.records.forEach((record: NocoRecordData) =>
        this.#addRecord(record)
      );
    }

    return this.#records;
  }

  findById(id: RecordID): NocoRecord | undefined {
    const response = this.#makeHTTPRequest({
      method: "GET",
      parameters: this.#params,
    }, id);
    if (response.success) this.#addRecord(response.responseData);

    return this.#records[0];
  }

  findByField(field: string, value: string): NocoRecord[] {
    this.#records = [];
    this.#params["where"] = `('${field}',eq,'${value}')`;
    let payload = {
      method: "GET",
      parameters: this.#params,
    };

    const response = this.#makeHTTPRequest(payload);
    if (response.success) {
      response.responseData.records.forEach((record: NocoRecordData) =>
        this.#addRecord(record)
      );
    }

    return this.#records;
  }

  findFirstByField(field: string, value: string): NocoRecord | undefined {
    this.#records = [];
    this.#params["where"] = `(${field},eq,${value})`;
    this.#params["limit"] = "1";
    const payload = {
      method: "GET",
      parameters: this.#params,
    };
    const response = this.#makeHTTPRequest(payload);
    if (response.success && response.responseData.records[0] != undefined) {
      this.#addRecord(response.responseData.records[0]);
    }

    return this.#records[0];
  }

  findAllRecords(): NocoRecord[] {
    this.#records = [];
    const payload = {
      method: "GET",
      parameters: this.#params,
    };
    const response = this.#makeHTTPRequest(payload);
    if (response.success) {
      response.responseData.records.forEach((record: NocoRecordData) =>
        this.#addRecord(record)
      );
    }

    return this.#records;
  }

  // *********
  // POST Functions
  // *********

  createRecords(records: NocoRecord | NocoRecord[] = this.records): boolean {
    if (Array.isArray(records) == false) records = [records];

    return records.every((record) => {
      const payload = { method: "POST", data: { fields: record.fields } };

      const response = this.#makeHTTPRequest(payload);
      if (response.success) {
        response.responseData.records.forEach((record: NocoRecordData) =>
          this.#addRecord(record)
        );
      }

      return response.success;
    });
  }

  // *********
  // PATCH Functions
  // *********

  update(records: NocoRecord | NocoRecord[] = this.records): boolean {
    if (Array.isArray(records) == false) records = [records];
    return records.every((record) => {
      const payload = {
        method: "PATCH",
        data: { id: record.id, fields: record.fields },
      };

      const response = this.#makeHTTPRequest(payload);
      if (response.success) this.#addRecord(response.responseData.records);

      return response.success;
    });
  }

  // *********
  // DELETE Functions
  // *********

  delete(records: RecordRef | RecordRef[]): boolean {
    if (!Array.isArray(records)) records = [records];

    return records.every((record) => {
      const payload = { method: "DELETE", data: { id: record.id } };
      return this.#makeHTTPRequest(payload).success;
    });
  }

  // *********
  // Other Functions
  // *********

  saveRecords(records: NocoRecord | NocoRecord[]): boolean {
    let success = false;
    if (this.#checkForArrayOrRecord(records)) records = [records];
    const recordsToUpdate = records
      .map((record) => {
        if (record.id) return record;
      })
      .filter(Boolean);
    const recordsToCreate = records
      .map((record) => {
        if (record.id == undefined || record.id == null) return record;
      })
      .filter(Boolean);

    if (recordsToUpdate?.length > 0) success = this.update(recordsToUpdate);
    if (recordsToCreate?.length > 0) {
      success = this.createRecords(recordsToCreate);
    }

    return success;
  }

  getParam(key: string): string | undefined {
    return this.#params[key];
  }

  newRecord(): NocoRecord {
    return new NocoRecord();
  }

  // ***********
  // Private Functions
  // ***********
  #addRecord(data: NocoRecordData): void {
    this.#records.push(NocoRecord.create(data));
  }

  #makeHTTPRequest(payload: NocoPayload, id: RecordID = ""): HTTPResponse {
    let url =
      `https://${this.endPointDomain}/api/v3/data/${this.baseID}/${this.tableID}/records`;
    if (id) url += `/${id}`;

    let debugMessage = `\n---------\nURL: ${url}\n\nPayload: ${
      JSON.stringify(payload)
    }`;

    const request = Object.assign(
      {
        url: url,
        headers: {
          "xc-token": this.#nocodb.apiToken,
          "Content-Type": "application/json",
        },
      },
      payload,
    );
    const http = HTTP.create();
    const response = http.request(request);

    if (response.success == false) {
      return this.#requestError(response, debugMessage);
    }

    debugMessage = `${debugMessage}\n\nHeaders: ${
      JSON.stringify(response.headers)
    }\n\nResponse: ${response.responseText}`;
    if (this.debug) console.log(debugMessage);

    this.#params = {};

    return response;
  }

  #requestError(response: HTTPResponse, debugMessage: string): HTTPResponse {
    this.#error = true;
    this.#errorMessage = `NocoDB Error: ${response.statusCode} - ${
      this.#checkError(response.statusCode)
    }`;
    DraftsUI.displayError(this.#errorMessage, { statusCode: response.statusCode });

    debugMessage = `${debugMessage}\n\n${this.#errorMessage}`;
    if (this.#debug) console.log(debugMessage);

    return response;
  }

  #parseResponteText(text: string): unknown {
    return JSON.parse(text);
  }

  #checkError(code: number): string {
    return this.errorCodes[code];
  }

  #checkForArrayOrRecord(obj: unknown): obj is NocoRecord {
    return Array.isArray(obj) == false && obj instanceof NocoRecord;
  }
}

// ***************
// * NocoRecord Class
// ***************
class NocoRecord implements ContentRecord {
  declare recordID: RecordID | null;
  declare data: NocoRecordFields;
  declare Title: string;
  declare Status?: string;
  declare Destination?: string;
  declare Slug?: string;
  declare Link?: string;

  constructor(id: RecordID | null, data: NocoRecordFields = {}) {
    this.recordID = id;
    this.data = data;
    Object.keys(this.data).forEach((method) => {
      const propName = method.replace(/ /g, "");
      Object.defineProperty(this, propName, {
        get: function myProperty(this: NocoRecord) {
          return this.data[method];
        },
        set: function setMyProperty(this: NocoRecord, value: unknown) {
          this.data[method] = value;
        },
      });
    });
  }

  static create(record: NocoRecordData): NocoRecord {
    return new NocoRecord(record.id, record.fields);
  }

  get fields(): NocoRecordFields {
    return this.data;
  }

  get id(): RecordID | null {
    return this.recordID;
  }

  set id(recordID: RecordID | null) {
    this.recordID = recordID;
  }

  addField(name: string, value: unknown): void {
    const propName = name.replace(/ /g, "");
    const propExists = propName in this;

    if (propExists == false) {
      Object.defineProperty(this, propName, {
        get: function getMyProperty(this: NocoRecord) {
          return this.data[name];
        },
        set: function setMyProperty(this: NocoRecord, value: unknown) {
          this.data[name] = value;
        },
      });
    }
    this.data[name] = value;
  }

  removeField(name: string): void {
    delete this.data[name];
  }

  valueOfField(name: string): unknown {
    return this.data[name];
  }
}
