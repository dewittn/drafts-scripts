class TestFS {
  declare data: unknown;

  constructor(data: unknown) {
    this.data = data;
  }

  read(): unknown {
    return this.data;
  }

  write(fileName: string, fileContent: unknown): boolean {
    console.log(JSON.stringify(fileContent));
    return true;
  }
}
