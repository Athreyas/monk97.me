#!/usr/bin/env python3
"""resume-pdf.py — build sites/root/athreyas-yelishetti-resume.pdf.

A two-page letter layout in the style of /resume. The text lives here as
well as in resume.html, so change both together, rerun this and commit the
PDF with the change.

Needs WeasyPrint (python3 -m pip install weasyprint) and the network, for
the two Google Fonts. Fails, and writes nothing, past two pages or if a
font did not load.
"""
import pathlib, sys
import weasyprint

OUT = pathlib.Path(__file__).resolve().parent.parent / 'sites/root/athreyas-yelishetti-resume.pdf'
MAX_PAGES = 2
FONTS = ('https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;600'
         '&family=JetBrains+Mono:wght@400;500&display=swap')

CSS = '''
@page{size:letter;margin:.6in .65in .6in;@bottom-left{content:"Athreyas Yelishetti";font:7.5pt "JetBrains Mono";color:#8a8376}@bottom-right{content:counter(page) " / " counter(pages);font:7.5pt "JetBrains Mono";color:#8a8376}}
@page:first{margin-top:.6in}
*{box-sizing:border-box}body{margin:0;font:9.7pt/1.5 "IBM Plex Sans";color:#24211c}
p,h1,h2,h3,ul,li{margin:0;padding:0}a{color:inherit;text-decoration:none}
h1{font:500 25pt/1.1 "JetBrains Mono";letter-spacing:-.6pt}
.role{font:500 10pt/1.4 "JetBrains Mono";color:#86603f;margin-top:4pt}
.contact{font:7.9pt/1.6 "JetBrains Mono";color:#5e594f;margin-top:9pt}.contact a,.contact span{white-space:nowrap}.contact i{color:#c9b9a3;font-style:normal;padding:0 4pt}
.sum{font-size:10.4pt;line-height:1.5;margin-top:11pt}
h2{font:500 12.5pt/1.2 "JetBrains Mono";border-top:.8pt solid #24211c;padding-top:8pt;margin:16pt 0 9pt;break-after:avoid}
.job{position:relative;padding-left:1.52in;margin-bottom:13pt}
.side{position:absolute;left:0;top:0;width:1.45in}.org{font:500 10.4pt/1.35 "JetBrains Mono"}.when{font:7.3pt/1.5 "JetBrains Mono";color:#6d675b;margin-top:2pt}
h3{font:600 10.2pt/1.4 "IBM Plex Sans";break-after:avoid}h3 em{font:400 7.6pt "JetBrains Mono";color:#6d675b;float:right;padding-top:2.5pt}
.lead{color:#4a453c;margin:2pt 0 0;break-after:avoid}
.nums{display:flex;gap:18pt;margin:8pt 0 3pt;break-inside:avoid}.nums div{flex:1}
.nums b{display:block;font:500 12.8pt/1.25 "JetBrains Mono";color:#86603f;letter-spacing:-.3pt}.nums span{display:block;font-size:8.2pt;line-height:1.35;color:#5e594f}
ul{list-style:none;margin-top:6pt}li{break-inside:avoid;padding:0 0 0 10pt;margin-bottom:4.6pt;position:relative}
li:before{content:"";position:absolute;left:0;top:5.2pt;width:3.2pt;height:3.2pt;background:#c08a5b}
li b,.proj b{font-weight:600}.gap{margin-top:11pt}
.grid{display:flex;flex-wrap:wrap;gap:9pt 24pt}.grid>div{width:3.43in;break-inside:avoid}.grid p{color:#4a453c}
.kv{padding-left:1.52in;position:relative;margin-bottom:4pt}.kv b{position:absolute;left:0;width:1.45in;font-weight:600}
.edu>div{display:flex;justify-content:space-between;margin-bottom:3pt}.edu span{color:#5e594f}
'''

BODY = '''
<h1>Athreyas Yelishetti</h1><p class="role">Senior Staff Site Reliability Engineer</p>
<p class="contact"><span>Bay Area</span><i>/</i><a href="mailto:athreyas.y@outlook.com">athreyas.y@outlook.com</a><i>/</i><a href="mailto:hey@monk97.me">hey@monk97.me</a><i>/</i><a href="https://monk97.me">monk97.me</a><br><a href="https://www.linkedin.com/in/athreyas/">linkedin.com/in/athreyas</a><i>/</i><a href="https://github.com/Athreyas">github.com/Athreyas</a></p>
<p class="sum">I build the systems that turn bare-metal servers into working production clusters. I’ve spent ten years on global infrastructure, at Zscaler on company-owned hardware and at Akamai on AWS. What interests me most is the infrastructure under AI: GPU fleets, bare metal, and getting new clusters live quickly and safely.</p>
<h2>Experience</h2>
<div class="job"><div class="side"><p class="org">Zscaler</p><p class="when">Dec 2021 to present</p></div>
<h3>Senior Staff Site Reliability Engineer</h3><p class="lead">I bring new clusters into production for Zscaler’s zero-trust proxy, a large bare-metal fleet that runs at a global scale on company-owned BSD and Linux servers.</p>
<div class="nums"><div><b>36 to 40 hours</b><span>to set up a full cluster before</span></div><div><b>2.5 to 3 hours</b><span>with the system I designed and built</span></div></div>
<ul><li><b>Provisioning:</b> designed and built a self-provisioning system, used to deploy multiple production clusters. Also built the terminal dashboard that follows each setup live.</li>
<li><b>Config drift:</b> the system prevents config drift by giving servers the agreed version before setup starts. A check across the cluster then shows any config that is missing or wrong.</li>
<li><b>Safer deployments:</b> led and built a check that compares production config before and after a deployment. It later caught a bad change during a rollout, and we rolled it back.</li>
<li><b>Hardware checks:</b> check each new server’s memory, disks, network cards and BIOS settings against its model, so faulty parts are found before setup.</li>
<li><b>Automation:</b> write the Python and Ansible automation for remote provisioning, build delivery and adding capacity behind live customer-facing IPs.</li></ul></div>
<div class="job"><div class="side"><p class="org">Akamai</p><p class="when">Jun 2019 to Dec 2021</p></div>
<h3>Senior Site Reliability Engineer</h3>
<div class="nums"><div><b>10</b><span>AWS regions for Enterprise Application Access, up from about 4</span></div><div><b>50+</b><span>points of presence</span></div><div><b>Hours to minutes</b><span>to recover from a bad release</span></div></div>
<ul><li><b>Upgrades:</b> built, with one teammate, a Python and Boto3 system that moves customer traffic off a site, upgrades it and brings it back. Engineers used to do this by hand.</li>
<li><b>Growth:</b> helped grow the service to more regions and points of presence with Terraform, Ansible and Python.</li>
<li><b>Recovery:</b> wrote the rollback script that cut bad-release recovery from hours to minutes.</li>
<li><b>Monitoring and access:</b> built Elasticsearch dashboards and Logstash pipelines, and added single sign-on and role-based access to internal tools. Also worked with Consul, RabbitMQ and Redis.</li></ul>
</div>
<div class="job" style="break-before:page"><div class="side"><p class="org">Akamai</p><p class="when">Jan 2017 to Jun 2019</p></div>
<h3>Escalation Engineer</h3>
<ul><li>Led 25 to 30 customer onboardings and supported 60 to 80 customers after launch.</li>
<li>Took the hardest customer problems through to a fix, by reproducing the failure in house and giving engineering what they needed to solve it.</li></ul></div>
<div class="job"><div class="side"><p class="org">Earlier roles</p><p class="when">2010 to 2016</p></div>
<ul style="margin-top:0"><li><b>Softcom, 2016:</b> Linux and Windows servers for the US Patent and Trademark Office.</li>
<li><b>Redcentric, 2013 to 2015:</b> application support and Nagios monitoring.</li>
<li><b>Apere, acquired by Citrix, 2010 to 2012:</b> single sign-on connectors for the Citrix App Store.</li></ul></div>
<h2>Projects</h2><div class="grid proj">
<div><b><a href="https://monk97.me/writing/inference">Home GPU server</a></b><p>Runs AI models on a 16 GB RTX PRO 2000. Moving from Ollama to llama.cpp took gpt-oss 20B from 60 to 80 tokens per second on the same card.</p></div>
<div><b><a href="https://monk97.me/lanterm">Lanterm</a></b><p>An open-source terminal dashboard for Linux servers, in Rust. It uses about 4 MB of memory, where the web page it replaced needed 1.6 GB.</p></div>
<div><b><a href="https://monk97.me/writing/squirreel">Squirreel</a></b><p>An open-source command-line tool for the Mac, in Rust, that saves your Apple TV purchases to your own storage.</p></div>
<div><b><a href="https://monk97.me/writing/sezit">Sezit</a></b><p>An open-source menu-bar app for the Mac, in Rust, that reads Claude Code’s replies aloud and skips the code, commands and file paths. Every word is spoken on the Mac itself.</p></div>
<div><b>Kraken</b><p>A Go tool that gives AI coding agents a shared, searchable memory.</p></div></div>
<h2>Skills</h2>
<p class="kv"><b>Infrastructure</b> Bare metal, Ansible, Terraform, Docker, Temporal, Proxmox, FreeBSD, Linux, Nginx, Kubernetes (K3s, home lab)</p>
<p class="kv"><b>Languages</b> Python, Bash, SQL, basic Go</p>
<p class="kv"><b>AWS</b> EC2, VPC, RDS, Route 53, S3, IAM, CloudWatch, CloudFormation, Boto3</p>
<p class="kv"><b>AI serving</b> llama.cpp, Ollama, Open WebUI</p>
<p class="kv"><b>Monitoring, access</b> Elasticsearch, Logstash, Kibana, Nagios, SAML, OAuth, LDAP</p>
<h2>Education</h2><div class="edu">
<div>Machine Learning (XCS229)<span>Stanford Online, in progress</span></div>
<div>Deep Generative Models (XCS236)<span>Stanford Online, 2026</span></div>
<div>Natural Language Processing with Deep Learning (XCS224N)<span>Stanford Online, 2026</span></div>
<div>MBA<span>William Jessup University</span></div>
<div>Master’s in Computer Science<span>Silicon Valley University</span></div>
<div>Bachelor’s in Information Technology<span>JNTU, Hyderabad</span></div></div>
'''

doc = weasyprint.HTML(string=f'''<html lang="en"><head><meta charset="utf-8">
<title>Athreyas Yelishetti, resume</title><meta name="author" content="Athreyas Yelishetti">
<link rel="stylesheet" href="{FONTS}"><style>{CSS}</style></head><body>{BODY}</body></html>''').render()

if len(doc.pages) > MAX_PAGES:
    sys.exit(f'the résumé is {len(doc.pages)} pages (limit {MAX_PAGES}), nothing written')
pdf = doc.write_pdf(uncompressed_pdf=True)
if b'JetBrains' not in pdf or b'Plex' not in pdf:
    sys.exit('a font did not load, nothing written')
doc.write_pdf(OUT)
print(f'wrote {OUT.name}: {len(doc.pages)} pages')
