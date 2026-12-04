#!/bin/bash

# This script wraps the `Atomium` binary, allowing the `chromedriver` server to
# execute it with positional arguments and environment variables. `chromedriver`
# only allows 'switches' to be specified when starting a browser, not positional
# arguments, so this script accepts the following special switches:
#
# * `atomium-path`: The path to the `Atomium` binary.
# * `atomium-args`: A space-separated list of positional arguments to pass to Atomium.
# * `atomium-env`:  A space-separated list of key=value pairs representing environment
#                variables to set for Atomium.
#
# Any other switches will be passed through to `Atomium`.

atomium_path=""
atomium_switches=()
atomium_args=()

for arg in "$@"; do
  case $arg in
    --atomium-path=*)
      atomium_path="${arg#*=}"
      ;;

    --atomium-args=*)
      atomium_arg_string="${arg#*=}"
      for atomium_arg in $atomium_arg_string; do
        atomium_args+=($atomium_arg)
      done
      ;;

    --atomium-env=*)
      atomium_env_string="${arg#*=}"
      for atomium_env_pair in $atomium_env_string; do
        export $atomium_env_pair
      done
      ;;

    *)
      atomium_switches+=($arg)
      ;;
  esac
done

echo "Launching Atomium" >&2
echo "${atomium_path}" ${atomium_args[@]} ${atomium_switches[@]} >&2
exec "${atomium_path}" ${atomium_args[@]} ${atomium_switches[@]}
