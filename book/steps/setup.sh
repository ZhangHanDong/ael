set -eu
unset GIT_DIR GIT_WORK_TREE GIT_INDEX_FILE GIT_COMMON_DIR
export PATH="$PWD/target/release:$PATH" AEL_NO_DAEMON=1
unset AEL_BASE AEL_ROOT
ael --version
ael assurance diff --help
ael doc assurance
