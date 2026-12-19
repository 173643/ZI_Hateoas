# NWM.(Porównanie 2 i 3 poziomu modelu Richardsona)

Prosty projekt porównujący podejście tworzenia aplikacji zawierającej technologie HATEOAS (poziom 3) ze standardowym tworzeniem aplikacji RestApi opartej wyłącznie na OpenApi bez HATEOAS (poziom 2).
Pod jeden backend udostępniający wszystkie endpointy podpięto dwa widoki.
Mają one jednakowy wygląd i działają w ten sam sposób, ale korzystają z różnych mechanizmów komunikacji z serwerem backendu.


## Technologie
* NodeJS (v26.14.0 lub nowsza), TypeScript, Express
* Baza danych: SQLite

## Instalacja i uruchomienie
Aby uruchomić projekt wystarczy wykonać poniższe kroki:

1. Sklonuj repozytorium:
   ```bash
   git clone https://github.com/173643/ZI_Hateoas
   ```
2. Przejdź do katalogu projektu:
   ```bash
   cd ZI_Hateoas
   ```

3. Zainstaluj wymagane zależności:
   ```bash
   npm install
   ```
4. Uruchom aplikację:
   ```bash
   npm start
   ```
