module.exports =
  activateCallCount: 0
  activationCommandCallCount: 0

  activate: ->
    @activateCallCount++

    atomium.commands.add 'atomium-workspace', 'activation-command', =>
      @activationCommandCallCount++
