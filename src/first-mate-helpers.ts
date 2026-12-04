// @ts-nocheck
module.exports = {
  fromFirstMateScopeId(firstMateScopeId) {
    let atomiumScopeId = -firstMateScopeId;
    if ((atomiumScopeId & 1) === 0) atomiumScopeId--;
    return atomiumScopeId + 256;
  },

  toFirstMateScopeId(atomiumScopeId) {
    return -(atomiumScopeId - 256);
  }
};
