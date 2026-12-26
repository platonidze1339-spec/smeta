using System;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Diagnostics;
using System.Reflection;
using System.Text;
using System.IO.Compression;
using System.Collections.Generic;
using System.Threading;
using System.Windows.Forms;

class Launcher {
 static readonly Dictionary<string,byte[]> assets = new Dictionary<string,byte[]>();
 static readonly Dictionary<string,string> mime = new Dictionary<string,string>{
  {".css","text/css"},{".js","application/javascript"},{".html","text/html; charset=utf-8"},
  {".png","image/png"},{".svg","image/svg+xml"},{".woff2","font/woff2"},
  {".webmanifest","application/manifest+json"}
 };
 static void Serve(object client) {
  try {
   using (TcpClient c=(TcpClient)client) {
    c.ReceiveTimeout=4000;
    c.SendTimeout=15000;
    using (NetworkStream stream=c.GetStream()) {
     var reader=new StreamReader(stream,Encoding.ASCII);
     string line=reader.ReadLine();
     if (line==null) return;
     for (int i=0;i<100 && !String.IsNullOrEmpty(reader.ReadLine());i++) {}
     string[] parts=line.Split(' ');
     string file=parts.Length==3 && parts[0]=="GET" ? parts[1].Split('?')[0].TrimStart('/') : "invalid";
     if(file=="")file="index.html";
     byte[] payload;
     bool ok=assets.TryGetValue(file,out payload);
     if(!ok) payload=new byte[0];
     var type=ok?mime[Path.GetExtension(file)]:"text/plain";
     var header=Encoding.ASCII.GetBytes("HTTP/1.1 "+(ok?"200 OK":"404 Not Found")+"\r\nCache-Control: no-cache\r\nContent-Type: "+type+"\r\nContent-Length: "+payload.Length+"\r\nConnection: close\r\n\r\n");
     stream.Write(header,0,header.Length);
     stream.Write(payload,0,payload.Length);
    }
   }
  }catch(IOException){}catch(SocketException){}
 }
 [STAThread] static void Main(string[] args) {
  bool testing=args.Length==1 && args[0]=="--test";
  int port=testing?28732:8732;
  string url="http://127.0.0.1:"+port+"/";
  try {
   using(var zip=new ZipArchive(Assembly.GetExecutingAssembly().GetManifestResourceStream("web.zip"))) {
    foreach(var item in zip.Entries) {
     if(!mime.ContainsKey(Path.GetExtension(item.Name)))continue;
     using(var buffer=new MemoryStream())using(var file=item.Open()){
      file.CopyTo(buffer);assets[item.FullName.Replace('\\','/')]=buffer.ToArray();
     }
    }
   }
   var server=new TcpListener(IPAddress.Loopback,port);
   try {server.Start();}
   catch(SocketException){
    using (var web=new WebClient()){
     web.Proxy=null;
     if(!web.DownloadString(url+"manifest.webmanifest").Contains("theme_color"))throw;
    }
    if(!testing)Process.Start(url);
    return;
   }
   if(!testing)Process.Start(url);
   while(server.Server.Poll(testing?15000000:1800000000,SelectMode.SelectRead))
    ThreadPool.QueueUserWorkItem(Serve,server.AcceptTcpClient());
   server.Stop();
  } catch(Exception error){
   if(!testing)MessageBox.Show(error.Message,"МояСмета");
  }
 }
}
