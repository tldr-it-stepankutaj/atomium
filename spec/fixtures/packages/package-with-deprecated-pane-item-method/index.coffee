class TestItem
  getUri: -> "test"

exports.activate = ->
  atomium.workspace.addOpener -> new TestItem
