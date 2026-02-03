# Quick Setup Instructions

## Important: Environment File Setup

1. **Rename `token.env` to `.env`**
   
   Vite only loads environment variables from `.env` files. You need to rename your `token.env` file to `.env`:
   
   ```bash
   # On Windows (PowerShell)
   Rename-Item token.env .env
   
   # On Linux/Mac
   mv token.env .env
   ```

2. **Verify the `.env` file contains:**
   ```
   VITE_MAPBOX_TOKEN=pk.eyJ1IjoicmVhZHkxeSIsImEiOiJjbWw3MmMxengwZ3BsM2Rxd2NwbjhkYnZmIn0.okllLPyrgwtbOFGUGrPdbw
   ```

3. **Start the development server:**
   ```bash
   npm run dev
   ```

The map should now load and you can click on any country to see the popup (bands data will show "No bands data available yet" until you provide the JSON file).

