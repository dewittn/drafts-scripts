class TestFS {
  constructor(data) {
    this.data = data;
  }

  read() {
    return this.data;
  }

  write(fileName, fileContent) {
    console.log(JSON.stringify(fileContent));
    return true;
  }
}
