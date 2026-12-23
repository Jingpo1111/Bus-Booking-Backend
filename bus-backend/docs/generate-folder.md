``` blash
Option 2: one file at a time

npx nest g module trip
npx nest g controller trip --no-spec
npx nest g service trip --no-spec
mkdir -p src/trip/dto
touch src/trip/dto/create-trip.dto.ts src/trip/dto/update-trip.dto.ts
```