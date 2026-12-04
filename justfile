
GROUP := "dad-group-37"
VERSION := "1.0.0"


kubectl-pods:
    kubectl get pods

kubectl-apply:
    kubectl apply -f deployment

# Não usar "kubectl delete -f deployment": apagava também o volume da base de dados
kubectl-update:
    kubectl apply -f deployment
    kubectl -n {{GROUP}} rollout restart deployment/laravel-app deployment/websocket-server deployment/vue-app

# Segredo partilhado entre o Laravel e o servidor WS (criar uma vez)
kubectl-secret token:
    kubectl -n {{GROUP}} create secret generic app-secrets --from-literal=WS_API_TOKEN={{token}}

# Popular a base de dados (só numa base de dados vazia)
laravel-seed:
    kubectl -n {{GROUP}} exec deploy/laravel-app -- php artisan db:seed --force


laravel-build group=GROUP version=VERSION:
    docker build -t registry-172.22.21.115.sslip.io/{{group}}/api:v{{version}} --platform linux/amd64 \
    -f ./deployment/DockerfileLaravel ./api
laravel-push group=GROUP version=VERSION:
    docker push registry-172.22.21.115.sslip.io/{{group}}/api:v{{version}}

vue-build group=GROUP version=VERSION:
    docker build -t registry-172.22.21.115.sslip.io/{{group}}/web:v{{version}} --platform linux/amd64 -f ./deployment/DockerfileVue ./frontend
vue-push group=GROUP version=VERSION:
    docker push registry-172.22.21.115.sslip.io/{{group}}/web:v{{version}}

ws-build group=GROUP version=VERSION:
    docker build -t registry-172.22.21.115.sslip.io/{{group}}/ws:v{{version}} --platform linux/amd64 -f ./deployment/DockerfileWS ./websockets
ws-push group=GROUP version=VERSION:
    docker push registry-172.22.21.115.sslip.io/{{group}}/ws:v{{version}}
