
const express=require("express");
const http=require("http");
const {Server}=require("socket.io");
const sqlite3=require("sqlite3").verbose();

const app=express();
const server=http.createServer(app);
const io=new Server(server);

const db=new sqlite3.Database("scoreboard.db");

db.serialize(()=>{
 db.run(`CREATE TABLE IF NOT EXISTS state(
 id INTEGER PRIMARY KEY,
 teamA TEXT, teamB TEXT,
 scoreA INTEGER, scoreB INTEGER,
 seconds INTEGER, running INTEGER)`);

 db.get("SELECT * FROM state WHERE id=1",(e,row)=>{
   if(!row){
    db.run("INSERT INTO state VALUES(1,'TEAM A','TEAM B',0,0,0,0)");
   }
 });
});

app.use(express.static("public"));

let timer=null;

function getState(cb){
 db.get("SELECT * FROM state WHERE id=1",(e,row)=>cb(row));
}

function saveState(s){
 db.run(`UPDATE state SET teamA=?,teamB=?,scoreA=?,scoreB=?,seconds=?,running=? WHERE id=1`,
 [s.teamA,s.teamB,s.scoreA,s.scoreB,s.seconds,s.running]);
}

function startTimer(){
 if(timer) return;
 timer=setInterval(()=>{
   getState(s=>{
     if(!s.running) return;
     if(s.seconds<2700){
       s.seconds++;
       saveState(s);
       io.emit("state",s);
     }
   });
 },1000);
}

io.on("connection",(socket)=>{
 getState(s=>socket.emit("state",s));

 socket.on("update",(data)=>{
   getState(s=>{
     Object.assign(s,data);
     saveState(s);
     io.emit("state",s);
   });
 });

 socket.on("start",()=>{
   getState(s=>{
     s.running=1;
     saveState(s);
     startTimer();
     io.emit("state",s);
   });
 });

 socket.on("pause",()=>{
   getState(s=>{
     s.running=0;
     saveState(s);
     io.emit("state",s);
   });
 });

 socket.on("reset",()=>{
   getState(s=>{
     s.seconds=0;
     s.running=0;
     saveState(s);
     io.emit("state",s);
   });
 });
});

server.listen(process.env.PORT||3000);
