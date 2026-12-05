'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');

// Home directory of another user, from /etc/passwd (POSIX only).
function homeOfUser(user) {
  try {
    for (const line of fs.readFileSync('/etc/passwd', 'utf8').split('\n')) {
      const fields = line.split(':');
      if (fields[0] === user) return fields[5];
    }
  } catch (error) {}
  return undefined;
}

module.exports = function(aPath) {
  if (!aPath.startsWith('~')) {
    return aPath;
  }

  const sepIndex = aPath.indexOf(path.sep);
  const user = sepIndex < 0 ? aPath.substring(1) : aPath.substring(1, sepIndex);
  const rest = sepIndex < 0 ? '' : aPath.substring(sepIndex);
  const home = user === '' ? os.homedir() : homeOfUser(user);
  if (home === undefined) {
    throw new Error(
      `Failed to expand the tilde in ${aPath} - user "${user}" does not exist`
    );
  }

  return `${home}${rest}`;
};
