# Cambodia commerce

    server/              API (see server/README.md)
    docker-compose.yml   PostgreSQL 16 + PostGIS

    docker compose up -d

If the database from the earlier `cambodia-commerce-db` folder is still running,
stop it first: both use port 5432. `server/prisma` replaces that folder.
