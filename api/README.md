docker-compose down -v && docker-compose up -d

docker exec quantum-db psql -U quantum_user -d quantum -c "\dt"