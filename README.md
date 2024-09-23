
# Dungeon Master 3
 by ak@mixpanel.com
 
make massive amount of realistic, fake data for mixpanel based on cohorts.

for a quicker version, with no UI see [Simple DM](https://github.com/ak--47/simpleDM)

# RUN

  - install dependencies
  `npm install` 
  
  - start the server
`npm run start`

- launch browser
`http://localhost:3000`

# DEVELOP
  - install dependencies
  `npm install` 
  
  - start dev server with live reload (front-end)
  `npm run dev`

OR

- start dev server with live reload (back-end; requires `ndb` global install)
 `npm run devNode`
 
 - launch browser
  `http://localhost:3000`


# about the UI
DM3's UI is vanilla javascript built on webcomponets. No other front-end framework is used.

Component data is stored in `data` attributes within each root web component. Two-way binding is provided by the `CustomEvent` API.

# about the server
DM's webserver is express on node.js with no front-end templating language. It has two routes:

- `GET` `/`
 serves the UI
 
- `POST` `/createDungeon`
invokes the "brain." it accepts a JSON config file served from the front-end. It caches this file, transforms it, and then uses that config to invoke "the brain". After the brain has generated fake data and send it to Mixpanel, the data is destroyed.

No state is stored on the server; it has no authentication, nor any concept of an "end-user".



# about the brain

"The brain" is DM's randomness engine. It runs as a forked process and generates large JSONL text files for `events` `user profiles` and `group profiles` according to [mixpanel's specification](https://developer.mixpanel.com/reference/events).

The general flow of data through this program is:
```
./controller/transformer.js (validate the dungeon and do expensive computations to setup a simulation)

  |> index.js (takes a "transformed" config)
      |> cohorts.js (parses each cohort)
          |> user.js (creates each user in a cohort)
              |> eventFlows.js (pick event flows for that cohort; determines 'flow' success + retention)
                  |> event.js (generates the actual events)
                      |> defaultEventProps.js (add the default event/super/group props if present)
                      |> propertyTypes.js (pick from the the properties specified for the event)
                  |> writeToFile.js (writes each event to a text file)

time.js (gets timestamps when needed)

./controller/sendData.js (read the text files line by line and sends the data to Mixpanel)
./controller/makeReports.js (user a service account to do build reports)
```
The whole "simulation" part is synchronous. Sending the data to Mixpanel is async. These still need to be benchmarked for performance.

### Packages Used

| Package | Purpose |
| ------ | ------ |
| chance.js | a really good mersenne twister implementation |
| graceful-fs | alternative to native `fs`; prevents `EMFILE` errors |
| js-base64 | Base64 Implementation similar to browsers |
| mixpanel | used for sending events; could not use to send profiles/groups as batch operations are not well-supported |
| daysjs | because moment was deprecated while I was working on this |
| node-fetch | for outgoing network requests |
| underscore | primarily used for `_.chunk()` to efficiently chunk large arrays of data |
| p-limit | to limit the number of concurrent connections in the promise pool |

### Dev Packages

| Package | Purpose |
| ------ | ------ |
| ndb | because chrome's devtools rock for debugging |
| nodemon | because 'rebooting the server' sucks |
