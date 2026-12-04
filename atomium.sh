#!/bin/bash

if [ "$(uname)" == 'Darwin' ]; then
  OS='Mac'
elif [ "$(expr substr $(uname -s) 1 5)" == 'Linux' ]; then
  OS='Linux'
else
  echo "Your platform ($(uname -a)) is not supported."
  exit 1
fi

case $(basename $0) in
  atomium-beta)
    CHANNEL=beta
    ;;
  atomium-nightly)
    CHANNEL=nightly
    ;;
  atomium-dev)
    CHANNEL=dev
    ;;
  *)
    CHANNEL=stable
    ;;
esac

# Only set the ATOMIUM_DISABLE_SHELLING_OUT_FOR_ENVIRONMENT env var if it hasn't been set.
if [ -z "$ATOMIUM_DISABLE_SHELLING_OUT_FOR_ENVIRONMENT" ]
then
  export ATOMIUM_DISABLE_SHELLING_OUT_FOR_ENVIRONMENT=true
fi

ATOMIUM_ADD=false
ATOMIUM_NEW_WINDOW=false
EXIT_CODE_OVERRIDE=

while getopts ":anwtfvh-:" opt; do
  case "$opt" in
    -)
      case "${OPTARG}" in
        add)
          ATOMIUM_ADD=true
          ;;
        new-window)
          ATOMIUM_NEW_WINDOW=true
          ;;
        wait)
          WAIT=1
          ;;
        help|version)
          REDIRECT_STDERR=1
          EXPECT_OUTPUT=1
          ;;
        foreground|benchmark|benchmark-test|test)
          EXPECT_OUTPUT=1
          ;;
        enable-electron-logging)
          export ELECTRON_ENABLE_LOGGING=1
          ;;
      esac
      ;;
    a)
      ATOMIUM_ADD=true
      ;;
    n)
      ATOMIUM_NEW_WINDOW=true
      ;;
    w)
      WAIT=1
      ;;
    h|v)
      REDIRECT_STDERR=1
      EXPECT_OUTPUT=1
      ;;
    f|t)
      EXPECT_OUTPUT=1
      ;;
  esac
done

if [ "${ATOMIUM_ADD}" = "true" ] && [ "${ATOMIUM_NEW_WINDOW}" = "true" ]; then
  EXPECT_OUTPUT=1
  EXIT_CODE_OVERRIDE=1
fi

if [ $REDIRECT_STDERR ]; then
  exec 2> /dev/null
fi

ATOMIUM_HOME="${ATOMIUM_HOME:-$HOME/.atomium}"
mkdir -p "$ATOMIUM_HOME"

if [ $OS == 'Mac' ]; then
  if [ -L "$0" ]; then
    SCRIPT="$(readlink "$0")"
  else
    SCRIPT="$0"
  fi
  ATOMIUM_APP="$(dirname "$(dirname "$(dirname "$(dirname "$SCRIPT")")")")"
  if [ "$ATOMIUM_APP" == . ]; then
    unset ATOMIUM_APP
  else
    ATOMIUM_PATH="$(dirname "$ATOMIUM_APP")"
    ATOMIUM_APP_NAME="$(basename "$ATOMIUM_APP")"
  fi

  if [ ! -z "${ATOMIUM_APP_NAME}" ]; then
    # If ATOMIUM_APP_NAME is known, use it as the executable name
    ATOMIUM_EXECUTABLE_NAME="${ATOMIUM_APP_NAME%.*}"
  else
    # Else choose it from the inferred channel name
    if [ "$CHANNEL" == 'beta' ]; then
      ATOMIUM_EXECUTABLE_NAME="Atomium Beta"
    elif [ "$CHANNEL" == 'nightly' ]; then
      ATOMIUM_EXECUTABLE_NAME="Atomium Nightly"
    elif [ "$CHANNEL" == 'dev' ]; then
      ATOMIUM_EXECUTABLE_NAME="Atomium Dev"
    else
      ATOMIUM_EXECUTABLE_NAME="Atomium"
    fi
  fi

  if [ -z "${ATOMIUM_PATH}" ]; then
    # If ATOMIUM_PATH isn't set, check /Applications and then ~/Applications for Atomium.app
    if [ -x "/Applications/$ATOMIUM_APP_NAME" ]; then
      ATOMIUM_PATH="/Applications"
    elif [ -x "$HOME/Applications/$ATOMIUM_APP_NAME" ]; then
      ATOMIUM_PATH="$HOME/Applications"
    else
      # We haven't found an Atomium.app, use spotlight to search for Atomium
      ATOMIUM_PATH="$(mdfind "kMDItemCFBundleIdentifier == 'com.github.atomium'" | grep -v ShipIt | head -1 | xargs -0 dirname)"

      # Exit if Atomium can't be found
      if [ ! -x "$ATOMIUM_PATH/$ATOMIUM_APP_NAME" ]; then
        echo "Cannot locate ${ATOMIUM_APP_NAME}, it is usually located in /Applications. Set the ATOMIUM_PATH environment variable to the directory containing ${ATOMIUM_APP_NAME}."
        exit 1
      fi
    fi
  fi

  if [ $EXPECT_OUTPUT ]; then
    "$ATOMIUM_PATH/$ATOMIUM_APP_NAME/Contents/MacOS/$ATOMIUM_EXECUTABLE_NAME" --executed-from="$(pwd)" --pid=$$ "$@"
    ATOMIUM_EXIT=$?
    if [ ${ATOMIUM_EXIT} -eq 0 ] && [ -n "${EXIT_CODE_OVERRIDE}" ]; then
      exit "${EXIT_CODE_OVERRIDE}"
    else
      exit ${ATOMIUM_EXIT}
    fi
  else
    open -a "$ATOMIUM_PATH/$ATOMIUM_APP_NAME" -n --args --executed-from="$(pwd)" --pid=$$ --path-environment="$PATH" "$@"
  fi
elif [ $OS == 'Linux' ]; then
  SCRIPT=$(readlink -f "$0")
  USR_DIRECTORY=$(readlink -f $(dirname $SCRIPT)/..)

  case $CHANNEL in
    beta)
      ATOMIUM_PATH="$USR_DIRECTORY/share/atomium-beta/atomium"
      ;;
    nightly)
      ATOMIUM_PATH="$USR_DIRECTORY/share/atomium-nightly/atomium"
      ;;
    dev)
      ATOMIUM_PATH="$USR_DIRECTORY/share/atomium-dev/atomium"
      ;;
    *)
      ATOMIUM_PATH="$USR_DIRECTORY/share/atomium/atomium"
      ;;
  esac

  #Will allow user to get context menu on cinnamon desktop enviroment
  if [[ "$(expr substr $(printenv | grep "DESKTOP_SESSION=") 17 8)" == "cinnamon" ]]; then
    cp "resources/linux/desktopenviroment/cinnamon/atomium.nemo_action" "/usr/share/nemo/actions/atomium.nemo_action"
  fi

  : ${TMPDIR:=/tmp}

  [ -x "$ATOMIUM_PATH" ] || ATOMIUM_PATH="$TMPDIR/atomium-build/Atomium/atomium"

  if [ $EXPECT_OUTPUT ]; then
    "$ATOMIUM_PATH" --executed-from="$(pwd)" --pid=$$ "$@"
    ATOMIUM_EXIT=$?
    if [ ${ATOMIUM_EXIT} -eq 0 ] && [ -n "${EXIT_CODE_OVERRIDE}" ]; then
      exit "${EXIT_CODE_OVERRIDE}"
    else
      exit ${ATOMIUM_EXIT}
    fi
  else
    (
    nohup "$ATOMIUM_PATH" --executed-from="$(pwd)" --pid=$$ "$@" > "$ATOMIUM_HOME/nohup.out" 2>&1
    if [ $? -ne 0 ]; then
      cat "$ATOMIUM_HOME/nohup.out"
      exit $?
    fi
    ) &
  fi
fi

# Exits this process when Atomium is used as $EDITOR
on_die() {
  exit 0
}
trap 'on_die' SIGQUIT SIGTERM

# If the wait flag is set, don't exit this process until Atomium kills it.
if [ $WAIT ]; then
  WAIT_FIFO="$ATOMIUM_HOME/.wait_fifo"

  if [ ! -p "$WAIT_FIFO" ]; then
    rm -f "$WAIT_FIFO"
    mkfifo "$WAIT_FIFO"
  fi

  # Block endlessly by reading from a named pipe.
  exec 2>/dev/null
  read < "$WAIT_FIFO"

  # If the read completes for some reason, fall back to sleeping in a loop.
  while true; do
    sleep 1
  done
fi
