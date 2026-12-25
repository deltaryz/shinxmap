#!/bin/sh
# one browser test, killed after 100 s: ./run.sh gen2.js webkit phone c
cd "$(dirname "$0")"; f=/tmp/run_$(echo "$*" | tr ' ./' '___').log
timeout -s KILL 100 node "$@" > $f 2>&1 < /dev/null; c=$?; echo "== $* exit $c, $(grep -c ^PASS $f) passed"; grep -v Skipping $f | grep -v ^PASS | cut -c1-500; exit $c
