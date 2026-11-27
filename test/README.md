# Running the tests

These four files cover the game engine in `shared/engine` and nothing else, so
they need no server, no browser and nothing installed. From the top of the repo
run `node --test` and Node finds all four on its own, or spell them out with
`node --test test/*.test.js`. One file at a time works too, which is the quick
way to stay in one place while you change something: `node --test
test/rules.test.js`. To run a single case by name, add
`--test-name-pattern "Trade Day"`. Please note that `node --test test/` does not
work on the Node build in this container, because it tries to run the folder as
if it were a file, so use one of the forms above instead.
