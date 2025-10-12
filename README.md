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


## How to build and publish docker image for cb-server (nest.js server)
1. If the dependency changed, rebuild base image in nx workspace root directory. We need to build it in linux/amd64 platform to run it in google cloud run.

docker buildx build --platform linux/amd64,linux/arm64 -t cooka-node-image:nx-base .

2. 
``` 
docker buildx build -f apps/cb-server/Dockerfile --platform linux/amd64,linux/arm64 -t phyeony/cooka:0.0.2 . 
```
4. 
```
docker push  phyeony/cooka:0.0.1
```