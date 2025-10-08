# Cook

> recommended to install nx via brew

## Run tasks

```sh
# server
nx serve cbs
# client
nx serve cbc
```

```sh
# serve each
nx serve cbc
nx serve cbs # NOTE: server is dep on build command

# or you want to build only
nx run-many -t=build

# To see all available targets to run for a project
nx show project cbc

```

## generate

```sh
nx g @nx/nest:app demo
nx g @nx/node:lib mylib
nx g @nxext/solid:app
```

## Others

```sh
# See the plugin list
nx list
# see the deps graph
nx graph
```
