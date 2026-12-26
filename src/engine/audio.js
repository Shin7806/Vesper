// All sound is synthesised here. An evening bell pattern plays through the array;
// its level follows the simulated field, so it fades when you step out of the beam.
export class Sound {
  constructor() { this.on = false; this.volume = .7; this.level = 1; this.beats = [] }

  start() {
    if (this.ctx) { this.ctx.resume(); return }
    const ctx = this.ctx = new AudioContext()
    this.master = new GainNode(ctx, { gain: 0 })
    const limiter = new DynamicsCompressorNode(ctx, { threshold: -14, ratio: 6 })
    this.master.connect(limiter).connect(ctx.destination)
    // Room: a generated impulse, five seconds of filtered noise
    const len = ctx.sampleRate * 4.5, ir = ctx.createBuffer(2, len, ctx.sampleRate)
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c)
      let lp = 0
      for (let i = 0; i < len; i++) { lp += ((Math.random() * 2 - 1) - lp) * (.5 * (1 - i / len) + .04); d[i] = lp * (1 - i / len) ** 2.6 }
    }
    this.room = new ConvolverNode(ctx, { buffer: ir })
    const wet = new GainNode(ctx, { gain: .9 })
    this.beam = new GainNode(ctx, { gain: 1 })
    this.beam.connect(this.master)
    this.beam.connect(this.room)
    this.room.connect(wet).connect(this.master)
    this.fx = new GainNode(ctx, { gain: .5 })
    this.fx.connect(this.master)
    this.fx.connect(this.room)
    // Air over water
    const n = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate), nd = n.getChannelData(0)
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1
    this.noise = n
    const air = new AudioBufferSourceNode(ctx, { buffer: n, loop: true })
    const f = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 320, Q: .4 }), g = new GainNode(ctx, { gain: .028 })
    air.connect(f).connect(g).connect(this.master)
    air.start()
    // Drone: two detuned fifths
    for (const [hz, a] of [[73.42, .05], [73.7, .05], [110.1, .028], [146.6, .016]]) {
      const o = new OscillatorNode(ctx, { type: 'sine', frequency: hz }), og = new GainNode(ctx, { gain: a })
      o.connect(og).connect(this.beam)
      o.start()
    }
    this.next = ctx.currentTime + .3
    this.step = 0
    this.timer = setInterval(() => this.schedule(), 200)
  }

  bell(t, hz, a) {
    const { ctx } = this
    this.beats.push(t)
    if (this.beats.length > 4) this.beats.shift()
    for (const [r, g, d] of [[.5, .30, 5.5], [1, .5, 4], [1.183, .22, 2.8], [1.506, .16, 2.2], [2, .22, 1.8], [2.514, .10, 1.1], [3.01, .07, .7]]) {
      const o = new OscillatorNode(ctx, { frequency: hz * r }), e = new GainNode(ctx, { gain: 0 })
      e.gain.setValueAtTime(0, t)
      e.gain.linearRampToValueAtTime(a * g, t + .006)
      e.gain.exponentialRampToValueAtTime(.0001, t + d)
      o.connect(e).connect(this.beam)
      o.start(t)
      o.stop(t + d + .05)
    }
  }

  schedule() {
    if (!this.on) return
    const scale = [293.66, 349.23, 440, 392, 587.33, 523.25, 440, 349.23], rest = [2.4, 1.2, 1.2, 2.4, 1.2, 2.4, 1.2, 3.6]
    while (this.next < this.ctx.currentTime + .5) {
      const i = this.step++ % scale.length
      this.bell(this.next, scale[i], .16)
      this.next += rest[i] * .9
    }
  }

  set({ on = this.on, volume = this.volume }) {
    this.volume = volume
    if (on && !this.on) { this.start(); this.next = Math.max(this.next ?? 0, this.ctx.currentTime + .2) }
    this.on = on
    if (this.ctx) this.master.gain.setTargetAtTime(on ? volume : 0, this.ctx.currentTime, .25)
  }

  // Seconds since each recent note, for the waves it sends over the water
  get ages() {
    if (!this.on || this.ctx?.state !== 'running') return []
    const now = this.ctx.currentTime - (this.ctx.outputLatency || 0)
    return this.beats.map(t => now - t).filter(a => a >= 0)
  }

  // 0..1 amplitude at the ear
  hear(level) {
    if (!this.ctx || Math.abs(level - this.level) < .01) return
    this.level = level
    this.beam.gain.setTargetAtTime(level, this.ctx.currentTime, .05)
  }

  // Mechanical detail: a latch tick, and a short servo sweep when the shells move
  tick(pitch = 1) {
    if (!this.on) return
    const { ctx } = this, t = ctx.currentTime
    const s = new AudioBufferSourceNode(ctx, { buffer: this.noise }), f = new BiquadFilterNode(ctx, { type: 'bandpass', frequency: 3200 * pitch, Q: 9 }), g = new GainNode(ctx, { gain: .5 })
    g.gain.exponentialRampToValueAtTime(.0001, t + .045)
    s.connect(f).connect(g).connect(this.fx)
    s.start(t, Math.random() * 2, .06)
  }

  servo(speed) {
    if (!this.ctx) return
    if (!this.motor) {
      const { ctx } = this
      const o = new OscillatorNode(ctx, { type: 'triangle', frequency: 120 }), f = new BiquadFilterNode(ctx, { type: 'bandpass', frequency: 900, Q: 2 }), g = new GainNode(ctx, { gain: 0 })
      o.connect(f).connect(g).connect(this.fx)
      o.start()
      this.motor = { o, g }
    }
    const a = Math.min(1, speed), t = this.ctx.currentTime
    this.motor.g.gain.setTargetAtTime(this.on ? a * .16 : 0, t, .06)
    this.motor.o.frequency.setTargetAtTime(110 + a * 170, t, .08)
  }

  pause(hidden) { if (this.ctx) hidden ? this.ctx.suspend() : this.on && this.ctx.resume() }
}
