## Environment setup

1. Make sure you have Node.js installed (version specified in `.nvmrc` - 20.16.0)

2. Install Podman:

    - **macOS**:

      ```bash
      # Install podman and podman-compose
      brew install podman podman-compose
 
      # Initialize podman machine
      podman machine init
 
      # Start podman machine
      podman machine start
      ```

    - **Windows**:

      ```bash
      # Using winget
      winget install RedHat.Podman
 
      # Or using Chocolatey
      choco install podman
 
      # Initialize podman machine
      podman machine init
 
      # Start podman machine
      podman machine start
      ```

3. Install dependencies:

```bash
npm install
```

4. Create your `.env` file from the template:

```bash
cp .env.template .env
```

5. Available commands:

| Command | Description |
|---------|-------------|
| `npm run dev` | Start the development server in watch mode and start the database |
| `npm run db:start` | Start the database |
| `npm run db:stop` | Stop the database |
| `npm run watch` | Run the development server in watch mode |
| `npm test` | Run tests |
| `npm run format` | Format code |

The development server will:

- Start PostgreSQL in a container
- Start the server in watch mode
- Show pretty logs
- Auto-reload on changes

## Troubleshooting

If you see database connection errors:

1. Make sure the database container is running:

   ```bash
   podman ps
   ```

2. If the container isn't running, try:

   ```bash
   npm run db:stop
   npm run db:start
   ```

3. If you still have issues, try removing the volume and starting fresh:
   ```bash
   podman-compose down -v
   npm run db:start
   ```