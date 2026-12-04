#pods check
kubectl get pods

#vue CHANGE VERSION upload  
docker build -t registry-172.22.21.115.sslip.io/dad-group-37/web:v1.0.0 --platform linux/amd64 -f ./deployment/DockerfileVue ./frontend  
docker push registry-172.22.21.115.sslip.io/dad-group-37/web:v1.0.0 
 
#websockets CHANGE VERSION  
docker build -t registry-172.22.21.115.sslip.io/dad-group-37/ws:v1.0.0 --platform linux/amd64 -f .\deployment\DockerfileWS .\websockets\  
docker push registry-172.22.21.115.sslip.io/dad-group-37/ws:v1.0.0

#API CHANGE VERSION  
docker build -t registry-172.22.21.115.sslip.io/dad-group-37/api:v1.0.0 --platform linux/amd64 -f .\deployment\DockerfileLaravel ./api  
docker push registry-172.22.21.115.sslip.io/dad-group-37/api:v1.0.0
