module.exports =
  activateCallCount: 0
  openerCount: 0

  activate: ->
    @activateCallCount++
    atomium.workspace.addOpener (filePath) =>
      if filePath is 'atomium://fictitious'
        @openerCount++
