#!/bin/bash
# make.sh OUT W H COVER clip:start:dur ... -> silent H.264 trailer: 1 s of the cover, then the clips, game-style crosshair on the clips
set -e; out=$1 W=$2 H=$3 cover=$4; shift 4
cx=$((W/2)) cy=$((H/2)); xh="drawbox=x=$((cx-24)):y=$((cy-1)):w=14:h=3:color=white@0.9:t=fill,drawbox=x=$((cx+10)):y=$((cy-1)):w=14:h=3:color=white@0.9:t=fill,drawbox=x=$((cx-1)):y=$((cy-24)):w=3:h=14:color=white@0.9:t=fill,drawbox=x=$((cx-1)):y=$((cy+10)):w=3:h=14:color=white@0.9:t=fill"
args=(-loop 1 -t 1 -i "$cover"); f="[0:v]scale=$W:$H,fps=30,setsar=1,format=yuv420p[v0];"; n=1; cat=""
for c in "$@"; do IFS=: read -r file ss dur <<< "$c"; args+=(-i "$file")
  f+="[$n:v]fps=30,trim=start=$ss:duration=$dur,setpts=PTS-STARTPTS,scale=$W:$H,setsar=1,$xh,format=yuv420p[v$n];"; n=$((n+1)); done
for i in $(seq 0 $((n-1))); do cat+="[v$i]"; done
ffmpeg -v error -y "${args[@]}" -filter_complex "$f${cat}concat=n=$n:v=1:a=0[o]" -map "[o]" -an -c:v libx264 -preset slow -crf 18 -pix_fmt yuv420p -movflags +faststart "$out"
ffprobe -v error -show_entries stream=width,height:format=duration,size -of compact "$out"
